import type { Plane } from '../flight/plane.ts';
import { FALL } from '../world/fall.ts';
import type { Solid } from '../world/furniture.ts';
import { lostPhone, type Person, personPose } from '../world/people.ts';
import { FLOOR, SEAT } from '../world/space.ts';
import { blend, clothIn, INK, moonlit, night, type Palette } from './palettes.ts';
import { box, circle, type Ctx, drawGlow, line, type Point } from './shapes.ts';

/** People: their faces, bodies and arms, whatever they're doing. */

/** None close to a wall colour, so people always stand out. */
const SHIRTS = ['#2a9d8f', '#ef476f', '#7b4fa3', '#3a6ea5', '#f4803c'];
const SKINS = ['#f6c9a4', '#c98d5f', '#8a5535', '#ffdcc0', '#a86b43'];
const HAIR = ['#2b1d1a', '#7a3e1d', '#e0a030', '#1d2440', '#b7472a'];

/** Everyone keeps their own skin and hair colour in the dark. */
export const skinIn = (skin: string, dark: boolean): string => moonlit(skin, dark, 0.45);

export const hairIn = (hair: string, dark: boolean): string => night(hair, dark, 0.6);

/** Splits a look into independent features. */
export const features = (look: number) => ({
  skin: SKINS[look % 5]!,
  hair: HAIR[Math.floor(look / 5) % 5]!,
  style: Math.floor(look / 25) % 3,
  shirt: SHIRTS[Math.floor(look / 75) % 5]!,
});

export const TROUSERS = ['#2f3e63', '#6b4a3a', '#4a5759', '#5b3a6b'];

/** A chair seen from the front, wide enough to show around whoever is in it. Look 1 is an office chair. */
export function drawChair(ctx: Ctx, s: Solid, p: Palette): void {
  const middle = s.x + s.w / 2;
  const office = s.look === 1;
  ctx.strokeStyle = p.solid;
  ctx.fillStyle = p.solid;
  ctx.lineCap = 'round';
  if (office) {
    // The same star base and castors as the empty ones.
    ctx.lineWidth = 11;
    line(ctx, [[middle, s.y + 10], [middle, FLOOR - 22]]);
    ctx.lineWidth = 9;
    line(ctx, [[middle - 48, FLOOR - 13], [middle, FLOOR - 25], [middle + 48, FLOOR - 13]]);
    for (const x of [-48, 48]) circle(ctx, middle + x, FLOOR - 7, 7);
  } else {
    ctx.lineWidth = 10;
    for (const side of [-1, 1]) line(ctx, [[middle + side * 45, s.y + 8], [middle + side * 49, FLOOR - 5]]);
  }
  // A padded back, then the seat.
  const half = office ? 56 : 52;
  const top = s.y - (office ? 136 : 122);
  box(ctx, middle - half, top, half * 2, s.y + 6 - top, office ? [34, 34, 18, 18] : [20, 20, 6, 6]);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, middle - half + 7, top + 7, half * 2 - 14, s.y - 8 - top, office ? [27, 27, 12, 12] : [13, 13, 3, 3]);
  ctx.fill();
  ctx.fillStyle = p.solid;
  box(ctx, middle - half - 5, s.y - 8, half * 2 + 10, 26, office ? 13 : 7);
  ctx.fill();
}

type Reaction = 'gasp' | 'fist' | null;
export const GASP_SECONDS = 1.3;

/** What someone does after a fright, once their hand is no longer dangerous. */
function reactionOf(person: Person, worldTime: number): Reaction {
  if (person.startledAt < 0 || personPose(person).phase === 'grab') return null;
  const t = worldTime - person.startledAt;
  if (t < GASP_SECONDS) return 'gasp';
  // Then those who tried to catch the frog shake a fist at it.
  return person.grabs && person.t >= 0 && t < GASP_SECONDS + 2 ? 'fist' : null;
}

export interface Face {
  /** Direction the eyes look, in radians. */
  gaze: number;
  mouth: 'smile' | 'grin' | 'open' | 'gasp' | 'frown' | 'scared' | 'focus';
  blink?: boolean;
}

/** The plane, and how many seconds ago it crashed, once it has. */
export type Watched = Plane & { down?: number };

/** How someone with their head here looks at a crash, once they've noticed it. */
export function crashFace(plane: Watched, x: number, y: number, look: number): Face | undefined {
  const noticed = (plane.down ?? -1) - 0.35 - (look % 5) * 0.12;
  return noticed > 0 ? { gaze: Math.atan2(plane.y - y, plane.x - x), mouth: noticed < 1.2 ? 'gasp' : 'smile' } : undefined;
}

export const blinking = (look: number, time: number): boolean => (time + look * 0.73) % 3.9 < 0.13;

/** A head from the front, centred on x = 0. */
export function drawHead(ctx: Ctx, y: number, skin: string, hair: string, bun: boolean, face: Face): void {
  ctx.fillStyle = skin;
  circle(ctx, 0, y, 33);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, y - 3, 34, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(10, y - 22, -33, y - 5);
  ctx.fill();
  if (bun) circle(ctx, 6, y - 40, 14);
  const { gaze, mouth, blink = false } = face;
  const wide = mouth === 'gasp' || mouth === 'scared';
  for (const x of [-12, 11]) {
    if (blink) {
      ctx.fillStyle = INK;
      ctx.fillRect(x - 6, y + 2, 12, 3);
      continue;
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y + 2, wide ? 10 : mouth === 'open' ? 8.5 : 7);
    ctx.fillStyle = INK;
    circle(ctx, x + Math.cos(gaze) * 3.5, y + 2 + Math.sin(gaze) * 3.5, mouth === 'scared' ? 3 : 3.6);
  }
  if (mouth === 'scared') {
    // Eyebrows up in the middle, and chattering teeth.
    ctx.strokeStyle = hair;
    ctx.lineWidth = 4;
    line(ctx, [[-21, y - 11], [-8, y - 16]]);
    line(ctx, [[20, y - 11], [7, y - 16]]);
    ctx.fillStyle = '#7a2331';
    box(ctx, -12, y + 14, 24, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const x of [-9, -2.5, 4]) ctx.fillRect(x, y + 16, 5, 8);
    return;
  }
  if (mouth === 'focus') {
    // Eyes a little narrowed, and the tip of the tongue out.
    ctx.fillStyle = skin;
    for (const x of [-12, 11]) ctx.fillRect(x - 9, y - 7, 18, 4);
    ctx.strokeStyle = hair;
    ctx.lineWidth = 4;
    line(ctx, [[-19, y - 9], [-7, y - 9]]);
    line(ctx, [[18, y - 9], [6, y - 9]]);
    ctx.fillStyle = '#ff7d96';
    box(ctx, 0, y + 17, 10, 10, [0, 0, 5, 5]);
    ctx.fill();
    ctx.strokeStyle = '#7a2331';
    line(ctx, [[-7, y + 17], [10, y + 17]]);
    return;
  }
  ctx.fillStyle = blend('#7a2331', skin, 0.12);
  ctx.beginPath();
  if (mouth === 'gasp') ctx.ellipse(0, y + 21, 7, 9, 0, 0, Math.PI * 2);
  else if (mouth === 'open') ctx.ellipse(0, y + 19, 7, 6, 0, 0, Math.PI * 2);
  else if (mouth === 'grin') ctx.arc(0, y + 12, 12, 0, Math.PI);
  else if (mouth === 'frown') ctx.arc(0, y + 23, 7, Math.PI, 0);
  else ctx.arc(0, y + 14, 7, 0, Math.PI);
  ctx.fill();
}

/** Lines bursting from the head at y. t goes from 0 to 1. */
export function drawSurprise(ctx: Ctx, y: number, t: number, dark: boolean): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = dark ? '#8e98d8' : '#ffffff';
  ctx.lineWidth = 6;
  ctx.globalAlpha = Math.max(0, 1 - t);
  for (const a of [-2.3, -1.85, -1.3, -0.85]) {
    const from = 50 + t * 16;
    line(ctx, [
      [Math.cos(a) * from, y + Math.sin(a) * from],
      [Math.cos(a) * (from + 17), y + Math.sin(a) * (from + 17)],
    ]);
  }
  ctx.restore();
}

export function drawPersonBody(ctx: Ctx, person: Person, dark: boolean, plane: Watched, worldTime: number, cadence = 7, face?: Face): void {
  const shade = (color: string) => clothIn(color, dark);
  const look = features(person.look);
  const skin = skinIn(look.skin, dark);
  const hair = hairIn(look.hair, dark);
  // Breathing, so nobody's ever a statue.
  const headY = person.y - 95 + Math.sin(worldTime * 2.1 + person.look) * 1.3;
  const reaction = reactionOf(person, worldTime);
  const phase = personPose(person).phase;
  const alert = phase === 'windup' || phase === 'grab' || reaction === 'gasp';
  const lost = lostPhone(person);
  const walking = person.walk > 0 && person.t < 0;
  // Whoever drops their phone stops in their tracks, with their feet coming together.
  const pace = !walking ? 0 : lost ? Math.max(0, 1 - (worldTime - person.startledAt) / 0.2) : 1;
  const stride = Math.sin(worldTime * cadence) * 17 * pace;
  // Sitting, the knees are at the chair's edge; standing, the legs start at the hip.
  const hip = person.standing ? person.y + 78 : SEAT + 4;
  const foot = person.standing ? FLOOR - 7 : FLOOR - 14;
  ctx.save();
  ctx.translate(person.x, -Math.abs(Math.cos(worldTime * cadence)) * 3 * pace);
  ctx.lineCap = 'round';
  const trousers = shade(TROUSERS[person.look % 4]!);
  // Sitting, the knees come forward and apart.
  const apart = person.standing ? 13 : 19;
  for (const side of [-1, 1]) {
    const footX = side * apart + side * stride;
    ctx.strokeStyle = trousers;
    ctx.lineWidth = 22;
    line(ctx, [[side * apart, hip], [footX, foot - 10]]);
    ctx.fillStyle = shade('#1f2233');
    box(ctx, footX - 19, foot - 6, 31, 13, [9, 6, 3, 3]);
    ctx.fill();
  }
  ctx.fillStyle = trousers;
  if (person.standing) {
    box(ctx, -31, person.y + 30, 62, hip + 10 - (person.y + 30), [0, 0, 14, 14]);
    ctx.fill();
  } else {
    box(ctx, -35, person.y + 44, 70, hip - person.y - 40, 16);
    ctx.fill();
    ctx.fillStyle = blend(trousers, '#ffffff', dark ? 0.03 : 0.07);
    for (const side of [-1, 1]) circle(ctx, side * apart, hip - 2, 16);
  }
  // Long hair falls behind the head.
  ctx.fillStyle = hair;
  if (look.style === 0) {
    box(ctx, -38, headY - 26, 76, 74, [34, 34, 14, 14]);
    ctx.fill();
  }
  ctx.fillStyle = shade(look.shirt);
  // Narrow enough that the arms cover its shoulders.
  box(ctx, -33, person.y - 62, 66, 112, [26, 26, 8, 8]);
  ctx.fill();
  ctx.fillStyle = skin;
  box(ctx, -10, person.y - 74, 20, 20, 6);
  ctx.fill();
  // The eyes follow the plane, or stay on the phone, even after it's been dropped.
  const watching = person.grabs || reaction === 'gasp';
  // Everyone turns to look at a crash, though not all at once, and blinks now and then.
  const seen = crashFace(plane, person.x, headY, person.look) ?? face;
  const blink = seen?.mouth !== 'focus' && seen?.mouth !== 'scared' && blinking(person.look, worldTime);
  drawHead(ctx, headY, skin, hair, look.style === 1, seen ? { ...seen, blink } : {
    blink,
    gaze: watching ? Math.atan2(plane.y - headY, plane.x - person.x) : lost ? 1.9 : 2.3,
    mouth: reaction === 'gasp' ? 'gasp' : alert ? 'open' : reaction === 'fist' || lost ? 'frown' : 'smile',
  });
  if (reaction === 'fist') {
    // Cross eyebrows.
    ctx.strokeStyle = hair;
    ctx.lineWidth = 5;
    line(ctx, [[-21, headY - 12], [-5, headY - 6]]);
    line(ctx, [[20, headY - 12], [4, headY - 6]]);
  } else if (reaction === 'gasp') {
    drawSurprise(ctx, headY, (worldTime - person.startledAt) / GASP_SECONDS, dark);
  }
  ctx.restore();
}

export function drawPersonArm(ctx: Ctx, person: Person, p: Palette, dark: boolean, worldTime: number): void {
  const pose = personPose(person);
  let { handX, handY, open } = pose;
  const look = features(person.look);
  const sleeve = clothIn(look.shirt, dark);
  const skin = skinIn(look.skin, dark);
  const shoulderY = person.y - 47;
  ctx.save();
  ctx.lineCap = 'round';
  // The idle arm: on the table, or hanging at their side.
  let idleX = person.x + (person.standing ? 40 : 34);
  let idleY = person.y + (person.standing ? 48 : -8);

  const reaction = reactionOf(person, worldTime);
  const since = worldTime - person.startledAt;
  if (reaction) {
    // Both hands fly to the cheeks; then one comes away as a shaking fist.
    const ease = Math.min(1, since / 0.14);
    const settle = reaction === 'gasp' ? 0 : Math.min(1, (since - GASP_SECONDS) / 0.2);
    const cheekY = person.y - 74;
    const toward = (from: number, to: number, u: number) => from + (to - from) * u;
    const shake = Math.sin(worldTime * 17) * 11;
    handX = toward(toward(handX, person.x - 31, ease), person.x - 66, settle);
    handY = toward(toward(handY, cheekY, ease), person.y - 96 + shake, settle);
    idleX = toward(idleX, person.x + 31, ease * (1 - settle));
    idleY = toward(idleY, cheekY, ease * (1 - settle));
    open = 0;
  } else if (lostPhone(person)) {
    // Then both arms drop to their sides: still held up, the empty hand looked like someone checking a watch.
    const drop = Math.min(1, (since - GASP_SECONDS) / 0.3);
    const cheekY = person.y - 74;
    handX = person.x - 31 - 9 * drop;
    idleX = person.x + 31 + 9 * drop;
    handY = idleY = cheekY + (idleY - cheekY) * drop;
  }
  drawArm(ctx, [person.x + 27, shoulderY], [idleX, idleY], 14, 0, p.solid, sleeve, skin);
  // The other one straightens as it reaches.
  const bend = pose.phase === 'grab' ? 0 : -14;
  drawArm(ctx, [person.x - 27, shoulderY], [handX, handY], bend, open, p.solid, sleeve, skin);
  if (!person.grabs) {
    // Absorbed in a phone.
    const dropped = lostPhone(person);
    // Once dropped, it tumbles to the floor and stays there.
    const landing = FLOOR - 9 - (pose.handY - 18);
    const fall = dropped ? Math.min(landing, (FALL / 2) * since * since) : 0;
    ctx.translate(pose.handX - 3, pose.handY - 18 + fall);
    ctx.rotate((fall / landing) * Math.PI * 2.5);
    ctx.fillStyle = p.solid;
    box(ctx, -9, -16, 17, 32, 4);
    ctx.fill();
    ctx.fillStyle = '#a5e8ff';
    ctx.fillRect(0, -12, 5, 23);
    if (dark) drawGlow(ctx, 9, -2, 60, '#a5e8ff');
  }
  ctx.restore();
}

/** Someone to draw who isn't one of the world's people. */
export function figure(of: Pick<Person, 'x' | 'y' | 'look' | 'startledAt'> & Partial<Person>): Person {
  return { home: of.x, standing: true, grabs: true, walk: 0, phase: 0, t: -1, targetX: 0, targetY: 0, ...of };
}

/** The arm of whoever has this look, in their own clothes. */
export function drawSleeve(ctx: Ctx, look: number, from: Point, to: Point, bend: number, p: Palette, dark: boolean): void {
  const { shirt, skin } = features(look);
  drawArm(ctx, from, to, bend, 0, p.solid, clothIn(shirt, dark), skinIn(skin, dark));
}

/** Bend pushes the elbow sideways. Hands are plain circles. Only whoever's grabbing at the plane opens theirs, which grows fingers as a warning. */
export function drawArm(
  ctx: Ctx,
  [x0, y0]: Point,
  [x1, y1]: Point,
  bend: number,
  open: number,
  edge: string,
  sleeve: string,
  skin: string,
): void {
  // A dark edge separates the sleeve from the shirt, and the hand from the wall.
  for (const [color, width] of [[edge, 23], [sleeve, 17]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2 + Math.abs(bend), x1, y1);
    ctx.stroke();
  }
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const reach = 10 + open * 14;
  for (const [color, grow] of [[edge, 3], [skin, 0]] as const) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 7 + grow * 2;
    circle(ctx, x1, y1, 10 + open * 4 + grow);
    if (open < 0.15) continue;
    for (const finger of [-1.5, -0.5, 0.5, 1.5]) {
      const a = angle + finger * 0.55 * open;
      line(ctx, [[x1, y1], [x1 + Math.cos(a) * reach, y1 + Math.sin(a) * reach]]);
    }
  }
}
