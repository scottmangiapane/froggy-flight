import { type Bird, birdPose, type Bug, type BugKind, bugPose, type Cat, catPose, type Mouse } from '../world/animals.ts';
import { CEILING, FLOOR } from '../world/space.ts';
import { blend, INK, type Palette } from './palettes.ts';
import { CAT, drawCatCollar, drawCatHead, drawCatLeg, drawCatTag, furIn } from './pets.ts';
import { box, circle, type Ctx, drawGlow, line, outline, oval, type Point, polygon } from './shapes.ts';

/** Bugs, birds, mice and cats. */

const CHEESE = '#ffd43b';

/** A mouse's head, facing right. Look is how far up its eye is, 0 to 1. */
function drawMouseHead(ctx: Ctx, x: number, y: number, fur: string, p: Palette, look = 0): void {
  ctx.fillStyle = fur;
  circle(ctx, x, y, 10);
  circle(ctx, x - 6, y - 10, 7.5);
  ctx.fillStyle = p.decor2;
  circle(ctx, x - 6, y - 10, 4);
  ctx.fillStyle = INK;
  circle(ctx, x + 3 - look, y - 2 - look * 2, 2.2);
  circle(ctx, x + 10 - look, y + 1 - look * 3, 2.4);
}

/** A hole in the skirting board, and whoever lives there. */
export function drawMouse(ctx: Ctx, m: Mouse, p: Palette, now: number, planeX: number): void {
  ctx.fillStyle = blend(p.decor, INK, 0.65);
  box(ctx, m.x - 21, FLOOR - 38, 42, 38, [21, 21, 0, 0]);
  ctx.fill();
  const fur = blend(p.decor, '#5a5f78', 0.55);
  if (m.kind === 'dreamer') drawDreamer(ctx, m, fur, p, now, planeX);
  else drawNibbler(ctx, m, fur, p, now);
}

/** Lying in its doorway with its chin on its paws, in love with some cheese. It glances up as you pass. */
function drawDreamer(ctx: Ctx, m: Mouse, fur: string, p: Palette, now: number, planeX: number): void {
  const breath = Math.sin(now * 2.2);
  const look = Math.max(0, 1 - Math.abs(planeX - m.x - 20) / 190);
  ctx.save();
  ctx.translate(m.x, FLOOR);
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(6, -11 - breath * 0.6, 15, 11 + breath * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const dx of [24, 31]) circle(ctx, dx, -3.5, 3.5);
  drawMouseHead(ctx, 20, -14 - breath * 0.5 - look * 3, fur, p, look);
  // A big wedge, with holes.
  ctx.fillStyle = CHEESE;
  polygon(ctx, [[40, 0], [66, 0], [66, -21]]);
  ctx.fillStyle = blend(CHEESE, '#b7791f', 0.4);
  circle(ctx, 60, -6.5, 3.2);
  circle(ctx, 52, -4, 2);
  ctx.restore();
  // Now and then, a sigh turns into a heart.
  const u = (now * 0.45 + m.x * 0.01) % 1;
  if (u > 0.6 || look > 0.3) return;
  const f = u / 0.6;
  const [x, y, r] = [m.x + 32 + Math.sin(f * 5) * 5, FLOOR - 40 - f * 34, 4.2];
  ctx.save();
  ctx.globalAlpha = Math.sin(f * Math.PI);
  ctx.fillStyle = '#ff6b8b';
  circle(ctx, x - r * 0.85, y, r);
  circle(ctx, x + r * 0.85, y, r);
  polygon(ctx, [[x - r * 1.75, y + r * 0.45], [x + r * 1.75, y + r * 0.45], [x, y + r * 2.5]]);
  ctx.restore();
}

/** In a hurry to get home. */
function drawNibbler(ctx: Ctx, m: Mouse, fur: string, p: Palette, now: number): void {
  const run = m.ranAt < 0 ? 0 : (now - m.ranAt) / 0.42;
  if (run >= 1) {
    // Safe inside, watching you go.
    ctx.fillStyle = '#ffffff';
    if (now - m.ranAt > 0.8) for (const dx of [-6, 6]) circle(ctx, m.x + dx, FLOOR - 17, 3.4);
    return;
  }
  ctx.save();
  ctx.translate(m.x - 118 * (1 - run), FLOOR);
  ctx.fillStyle = ctx.strokeStyle = fur;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.quadraticCurveTo(-36, -4, -42, -16 + Math.sin(now * (run > 0 ? 40 : 4)) * 5);
  ctx.stroke();
  // Sitting up over a crumb, until it isn't.
  const up = run > 0 ? 0 : 1;
  ctx.beginPath();
  ctx.ellipse(-3, -13 - up * 3, 18 - up * 4, 12 + up * 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const nibble = up * Math.sin(now * 17) * 1.2;
  if (up) {
    ctx.fillStyle = CHEESE;
    polygon(ctx, [[17, -8], [32, -8], [32, -18]]);
  }
  drawMouseHead(ctx, 11, -18 - up * 9 + nibble, fur, p);
  ctx.restore();
}

export function drawBird(ctx: Ctx, b: Bird, p: Palette, worldTime: number, time: number): void {
  const pose = birdPose(b, worldTime);
  // The perch is a pale ring: background, not an obstacle.
  ctx.strokeStyle = p.decor;
  ctx.lineWidth = 6;
  line(ctx, [[b.x, CEILING], [b.x, b.y - 48]]);
  ctx.beginPath();
  ctx.arc(b.x, b.y - 14, 34, 0, Math.PI * 2);
  ctx.stroke();

  const fleeing = pose.phase === 'flee';
  if (fleeing) {
    // A few feathers left behind.
    const t = worldTime - b.fledAt;
    ctx.fillStyle = p.accent;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t / 1.8);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const fx = b.x + (i - 1.5) * 20 + Math.sin(t * 4 + i * 2) * 12;
      ctx.ellipse(fx, b.y + t * (45 + i * 14), 9, 3.5, Math.sin(t * 4 + i) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(pose.x, pose.y);
  // It faces the way it's going, and it's no longer a threat.
  if (fleeing) {
    ctx.scale(-0.9, 0.9);
    ctx.rotate(0.3);
  }
  ctx.lineJoin = 'round';
  const flying = pose.phase === 'fly' || fleeing;
  const flap = pose.phase === 'perch' ? 0.25 : Math.sin(time * (flying ? 22 : 34));
  ctx.fillStyle = p.solid;
  polygon(ctx, [[12, -4], [40, -13], [37, 5]]);
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 16, flying ? 0 : -0.25, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, -15, -9, 12);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[-25, -13], [-40, -7], [-25, -3]]);
  if (pose.phase === 'perch') {
    ctx.beginPath();
    ctx.ellipse(7, 1, 15, 8, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    polygon(ctx, [[-8, -3], [16, -3], [15, -3 - flap * 36]]);
  }
  ctx.fillStyle = '#ffffff';
  circle(ctx, -18, -12, 4.5);
  ctx.fillStyle = INK;
  circle(ctx, -19, -12, 2.2);
  ctx.restore();
}

export function drawBug(ctx: Ctx, kind: BugKind, at: { x: number; y: number }, p: Palette, dark: boolean, time: number): void {
  const flap = Math.sin(time * (kind === 'moth' ? 16 : 45) + at.x * 0.01);
  ctx.save();
  ctx.translate(at.x, at.y);
  if (kind === 'butterfly') {
    drawGlow(ctx, 0, 0, 44, dark ? p.bright : '#ffffff');
    ctx.scale(0.8, 0.8);
    const open = 0.35 + 0.65 * Math.abs(Math.sin(time * 7 + at.x * 0.01));
    for (const [color, grow] of [[INK, 2.5], [dark ? '#ffb3d9' : '#ff70a6', 0]] as const) {
      ctx.fillStyle = color;
      for (const side of [-1, 1]) {
        for (const [wy, rx, ry] of [[-9, 15, 13], [10, 11, 10]] as const) {
          ctx.beginPath();
          ctx.ellipse(side * (rx * open + 2), wy, rx * open + grow, ry + grow, side * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.fillStyle = '#ffffff';
    for (const side of [-1, 1]) circle(ctx, side * 17 * open, -10, 4 * open);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (kind === 'dragonfly') {
    drawGlow(ctx, 0, 0, 42, dark ? p.bright : '#ffffff');
    // Smaller than the frog that eats it.
    ctx.scale(0.62, 0.62);
    // Four long wings: each pair beats in turn, and the far side shows beneath.
    for (const [far, x, lean, beat] of [[true, -5, -2.1, 0], [true, 5, -1.05, 1.9], [false, -5, -1.95, 0], [false, 5, -0.9, 1.9]] as const) {
      const lift = Math.sin(time * 24 + beat);
      const length = far ? 27 : 36;
      ctx.save();
      ctx.translate(x, -5);
      // Up, then down past the body.
      ctx.rotate(far ? -lean + lift * 0.35 : lean + lift * 0.4 * (x < 0 ? -1 : 1));
      const wing: Point[] = [[0, -1.5], [length * 0.55, -6], [length * 0.9, -5], [length, 0], [length * 0.85, 4], [0, 1.5]];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      outline(ctx, wing);
      ctx.fillStyle = far ? '#b9dcf5' : '#e8f7ff';
      polygon(ctx, wing);
      ctx.restore();
    }
    // A slim tail in segments, a round chest, and a head that's nearly all eyes.
    const curl = Math.sin(time * 3 + at.x * 0.01) * 3;
    ctx.fillStyle = INK;
    polygon(ctx, [[4, -7.5], [38, -8.5 - curl], [43, -4 - curl], [38, 0.5 - curl], [4, 7.5]]);
    circle(ctx, 0, 0, 12.5);
    circle(ctx, -14, -1, 11);
    ctx.fillStyle = p.bright;
    polygon(ctx, [[4, -4], [37, -5.5 - curl], [39, -4 - curl], [37, -2.5 - curl], [4, 4]]);
    circle(ctx, 0, 0, 9);
    ctx.fillStyle = INK;
    for (const u of [0.3, 0.52, 0.74]) ctx.fillRect(4 + 34 * u, -6 - curl * u - u, 3, 9 - u * 5);
    ctx.fillStyle = '#ffffff';
    circle(ctx, -15, -2, 7.5);
    ctx.fillStyle = INK;
    circle(ctx, -17, -2, 4);
    ctx.restore();
    return;
  }
  const moth = kind === 'moth';
  // With the lights off, every little bug turns out to be a firefly.
  if (dark) drawGlow(ctx, 6, 3, 62 + Math.sin(time * 4 + at.y) * 8, '#ffe066');
  else drawGlow(ctx, 0, 0, 30, '#ffffff');
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    if (moth) ctx.ellipse(side * 9 + 2, -6, 13, 9 + flap * 5, side * 0.6, 0, Math.PI * 2);
    else ctx.ellipse(side * 6 + 3, -11, 5.5, 10, side * (0.7 + flap * 0.25), 0, Math.PI * 2);
    ctx.fill();
  }
  // Body, with a dark edge so it stands out in every room.
  for (const [color, grow] of [[INK, 2.5], [p.bright, 0]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, (moth ? 6 : 12) + grow, (moth ? 12 : 9) + grow, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dark) {
    ctx.fillStyle = '#ffe066';
    circle(ctx, moth ? 0 : 7, moth ? 7 : 1, 7);
  }
  ctx.fillStyle = INK;
  if (moth) {
    circle(ctx, -3, -7, 2.2);
    circle(ctx, 3, -7, 2.2);
  } else {
    circle(ctx, -8, -2, 3);
  }
  ctx.restore();
}

/** The nearest bug a sitting cat can't resist, as an offset from its feet. */
export function bugNear(bugs: Bug[], cat: Cat, worldTime: number): { x: number; y: number } | null {
  const at = catPose(cat, worldTime);
  let best: { x: number; y: number } | null = null;
  let nearest = 330;
  for (const b of bugs) {
    if (b.state === 'caught' || Math.abs(b.x - at.x) > 400) continue;
    const pose = bugPose(b, worldTime);
    const distance = Math.hypot(pose.x - at.x, pose.y - (at.y - 50));
    if (distance < nearest) {
      nearest = distance;
      best = { x: pose.x - at.x, y: pose.y - at.y };
    }
  }
  return best;
}

/** Down one side of a sitting cat: where a curve between these gets to, t of the way along. */
const along = (t: number, [a, b, c, d]: readonly [number, number, number, number]) =>
  (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;

/** Each side of a sitting cat, from its neck to the floor: across, then down. */
const SIDES = [[[0, -16, -24, -22], [-58, -58, -40, -3.5]], [[0, 20, 30, 27], [-58, -54, -24, -3.5]]] as const;

/** Whether a place is inside a sitting cat's body. */
function inSitting(x: number, y: number): boolean {
  if (y < -58 || y > -3.5) return false;
  const [across, down] = SIDES[x < 0 ? 0 : 1]!;
  let [low, high] = [0, 1];
  for (let i = 0; i < 9; i++) {
    const t = (low + high) / 2;
    if (along(t, down) < y) low = t;
    else high = t;
  }
  return Math.abs(x) < Math.abs(along(low, across));
}

export function drawCat(
  ctx: Ctx,
  cat: Cat,
  p: Palette,
  dark: boolean,
  worldTime: number,
  time: number,
  bug: { x: number; y: number } | null,
  /** Where it's looking, unless there's a bug to swat. */
  target: { x: number; y: number },
  watching = false,
): void {
  const pose = catPose(cat, worldTime);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.lineJoin = 'round';
  const [fur, brown, cream] = [CAT.fur, CAT.dark, CAT.cream].map((color) => furIn(color, dark)) as [string, string, string];
  /** Its tail, then its body, each with an outline. */
  const shape = (tail: () => void, body: () => void) => {
    ctx.lineCap = 'round';
    for (const [color, w] of [[p.solid, 16], [brown, 9]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      tail();
      ctx.stroke();
    }
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 7;
    ctx.fillStyle = fur;
    ctx.beginPath();
    body();
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  };

  let headX = -4;
  let headY = -60;
  /** How far it's turned in the air. */
  let turned = 0;
  /** Its middle and size, when it's lying flat. */
  let body = [0, 0, 1, 1] as [number, number, number, number];
  if (pose.phase === 'sit') {
    const swish = Math.sin(time * 3 + cat.x) * 12;
    shape(() => {
      ctx.moveTo(14, -7);
      ctx.bezierCurveTo(52, -4, 52, -34, 42 + swish, -48);
    }, () => {
      ctx.moveTo(-22, -3.5);
      ctx.bezierCurveTo(-24, -40, -16, -58, 0, -58);
      ctx.bezierCurveTo(20, -54, 30, -24, 27, -3.5);
    });
    // A white chest, and dark legs with white paws.
    ctx.fillStyle = cream;
    oval(ctx, -6, -28, 10, 15);
    for (const x of [-18, -4]) {
      ctx.fillStyle = brown;
      box(ctx, x, -21, 11, 15, 5);
      ctx.fill();
      ctx.fillStyle = cream;
      box(ctx, x - 1, -11, 13, 8, 4);
      ctx.fill();
    }
    if (bug) {
      // Two quick swats, then a pause to think about it.
      const beat = (time * 0.9 + cat.x) % 1;
      const swat = beat < 0.6 ? Math.sin((beat / 0.6) * Math.PI * 2) ** 2 : 0;
      const side = bug.x < 0 ? -1 : 1;
      // Out to the side, so the paw isn't lost behind its head.
      const up = bug.y + 34;
      const angle = Math.atan2(up, side * Math.max(Math.abs(bug.x), Math.abs(up) * 0.7));
      const reach = 14 + swat * 48;
      drawCatLeg(ctx, p, dark, [side * 14, -32], [side * 14 + Math.cos(angle) * reach, -32 + Math.sin(angle) * reach]);
      headX += side * 5;
    }
  } else if (pose.phase === 'crouch') {
    const wiggle = Math.sin(time * 38) * 3;
    shape(() => {
      ctx.moveTo(30, -14);
      ctx.quadraticCurveTo(56, -20, 56 + wiggle, -46);
    }, () => ctx.ellipse(6 + wiggle, -19, 36, 16, 0, 0, Math.PI * 2));
    ctx.fillStyle = brown;
    oval(ctx, 16 + wiggle, -25, 15, 7);
    ctx.fillStyle = cream;
    for (const x of [-22, 1]) {
      box(ctx, x + wiggle, -11, 17, 7.5, 3.5);
      ctx.fill();
    }
    headX = -28;
    headY = -26;
    body = [6 + wiggle, -19, 36, 16];
  } else {
    ctx.translate(0, -24);
    turned = (0.5 - pose.u) * 1.5;
    ctx.rotate(turned);
    drawCatLeg(ctx, p, dark, [-22, 4], [-50, -8]);
    drawCatLeg(ctx, p, dark, [-20, 8], [-46, 14]);
    drawCatLeg(ctx, p, dark, [22, 6], [46, 20]);
    shape(() => {
      ctx.moveTo(28, -4);
      ctx.quadraticCurveTo(52, -10, 62, 6);
    }, () => ctx.ellipse(0, 0, 38, 17, 0, 0, Math.PI * 2));
    ctx.fillStyle = brown;
    oval(ctx, 11, -7, 16, 7);
    ctx.fillStyle = cream;
    oval(ctx, -3, 10, 19, 5);
    headX = -32;
    headY = -13;
    body = [0, 0, 38, 17];
  }

  ctx.translate(headX, headY);
  if (pose.phase !== 'sit') {
    const [bx, by, rx, ry] = body;
    drawCatCollar(ctx, dark, Math.atan2(by - headY, bx - headX), (x, y) => ((x + headX - bx) / rx) ** 2 + ((y + headY - by) / ry) ** 2 < 1);
  }
  if (pose.phase === 'sit') {
    // Half asleep, until it sees a bug.
    const gaze = bug ? [bug.x / 60, (bug.y + 60) / 60] as const : [(target.x - pose.x) / 150, (target.y - pose.y + 60) / 150] as const;
    drawCatCollar(ctx, dark, Math.PI / 2, (x, y) => inSitting(x + headX, y + headY));
    drawCatTag(ctx, p, dark);
    drawCatHead(ctx, p, dark, gaze, bug || watching ? 1 : 0.5);
  } else {
    // Going for the plane, it never takes its eyes off it, and keeps its head up however it's turning.
    ctx.rotate(-turned);
    const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
    const dx = target.x - pose.x - (headX * cos - headY * sin);
    const dy = target.y - pose.y - (turned === 0 ? headY : headX * sin + headY * cos - 24);
    const far = Math.max(1, Math.hypot(dx, dy));
    drawCatHead(ctx, p, dark, [dx / far, dy / far]);
  }
  ctx.restore();
}
