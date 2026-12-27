import type { Display } from './display.ts';
import { blend, paletteFor, type Palette } from './palettes.ts';
import type { Plane } from './plane.ts';
import { type Catch, MAX_STREAK, mouthOf, type Run } from './run.ts';
import { flameHeight, personPose, roomAt, sizzle, STOVE_DRAFT, toasterHeat, toastPoses } from './world.ts';
import type { Person, PullCord, Stove, Toaster } from './world.ts';
import { birdPose, type BugKind, bugPose, CEILING, catPose, fanPower, FLOOR, VACUUM_DRAFT, VACUUM_HEIGHT } from './world.ts';
import { SWING_RADIUS, swingPose, VACUUM_WIDTH, vacuumX, WORLD_HEIGHT } from './world.ts';
import type { Bed, Bird, Cat, Swing, Fan, Room, Solid, Theme, Vacuum, Vent } from './world.ts';

type Ctx = CanvasRenderingContext2D;

/** Always show at least this much of the world sideways, even in portrait. */
const MIN_VIEW_WIDTH = 760;
const PLANE_SCREEN_X = 0.26;
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

export interface Scene {
  run: Run;
  time: number;
  trail: { x: number; y: number }[];
  /** Points floating up from eaten bugs; t is when they appeared. */
  popups: (Catch & { t: number })[];
  score: number;
  best: number;
  /** Waiting for a press before flying. */
  waiting: boolean;
  /** Seconds since the crash, or null while flying. */
  crashTime: number | null;
  crashPose: { x: number; y: number; angle: number };
  /** Fades the new run in, from 1 to 0. */
  wipe: number;
}

export function render(display: Display, scene: Scene): void {
  const { ctx, width, height } = display;
  const { run, time } = scene;
  const { world, plane } = run;
  const scale = Math.min(height / WORLD_HEIGHT, width / MIN_VIEW_WIDTH);
  const viewW = width / scale;
  const viewH = height / scale;
  const left = plane.x - viewW * PLANE_SCREEN_X;
  const right = left + viewW;
  const top = (WORLD_HEIGHT - viewH) / 2;
  const visible = (x0: number, x1: number) => x1 > left - 80 && x0 < right + 80;

  let shake = 0;
  if (scene.crashTime !== null) shake = 9 * Math.max(0, 1 - scene.crashTime / 0.3);

  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-left + Math.sin(time * 90) * shake, -top + Math.cos(time * 77) * shake);

  const paletteAt = (x: number): Palette => {
    const room = roomAt(world, x);
    return paletteFor(room.index, room.dark);
  };
  const darkAt = (x: number) => roomAt(world, x).dark;

  for (const room of world.rooms) {
    if (visible(room.x0, room.x1)) drawRoom(ctx, room, left, right, top, viewH);
  }
  for (const v of world.vents) {
    if (visible(v.x, v.x + v.w)) drawVent(ctx, v, paletteAt(v.x), time, darkAt(v.x));
  }
  for (const f of world.fans) {
    if (!visible(f.x, f.x + f.w) || darkAt(f.x)) continue;
    if (f.up > 0) drawSteam(ctx, f, time);
    else drawAir(ctx, f, fanPower(f, world.time), time);
  }
  for (const v of world.vacuums) {
    if (visible(v.x, v.x + v.w)) drawVacuum(ctx, v, paletteAt(v.x), world.time, time, darkAt(v.x));
  }
  for (const b of world.beds) {
    if (visible(b.x, b.x + b.w)) drawBed(ctx, b, paletteAt(b.x), world.time);
  }
  for (const p of world.people) {
    if (visible(p.x, p.x)) drawPersonBody(ctx, p, darkAt(p.x), plane, world.time);
  }
  for (const t of world.toasters) {
    if (visible(t.x, t.x)) drawToast(ctx, t, world.time, darkAt(t.x));
  }
  for (const s of world.solids) {
    if (visible(s.x, s.x + s.w)) drawSolid(ctx, s, paletteAt(s.x), time, darkAt(s.x));
  }
  for (const t of world.toasters) {
    if (visible(t.x, t.x)) drawToasterGlow(ctx, t, world.time);
  }
  for (const s of world.stoves) {
    if (visible(s.x, s.x)) drawStove(ctx, s, paletteAt(s.x), world.time, time, darkAt(s.x));
  }
  for (const p of world.people) {
    if (visible(p.x - 200, p.x + 200)) drawPersonArm(ctx, p, paletteAt(p.x), darkAt(p.x));
  }
  for (const c of world.cords) {
    if (visible(c.x, c.x)) drawPullCord(ctx, c, paletteAt(c.x), world.time, time, darkAt(c.x));
  }
  for (const c of world.cats) {
    if (visible(c.x, c.x)) drawCat(ctx, c, paletteAt(c.x), world.time, time);
  }

  for (const s of world.swings) {
    if (visible(s.x - 250, s.x + 250)) drawSwing(ctx, s, paletteAt(s.x), world.time, darkAt(s.x));
  }
  for (const b of world.birds) {
    const x = birdPose(b).x;
    if (visible(Math.min(x, b.x), b.x)) drawBird(ctx, b, paletteAt(b.x), time);
  }

  drawTrail(ctx, scene.trail);
  if (scene.crashTime === null && darkAt(plane.x)) drawGlow(ctx, plane.x, plane.y, 70, '#ffffff');
  if (scene.crashTime === null) {
    drawPlane(ctx, scene, scene.waiting ? Math.sin(time * 2.4) * 7 : 0);
  } else {
    drawCrumple(ctx, scene.crashPose, time);
  }
  for (const b of world.bugs) {
    if (b.state !== 'caught' && visible(b.x - 130, b.x + 130)) {
      drawBug(ctx, b.kind, bugPose(b, world.time), paletteAt(b.x), darkAt(b.x), time);
    }
  }
  if (scene.crashTime === null) drawTongue(ctx, scene, paletteAt(plane.x), darkAt(plane.x));
  drawPopups(ctx, scene, paletteAt(plane.x));
  if (scene.waiting) drawHint(ctx, plane.x + 6, plane.y + 125, time);
  ctx.restore();

  const palette = paletteAt(plane.x);
  if (scene.wipe > 0) {
    ctx.globalAlpha = scene.wipe;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
  }
  drawScore(display, scene, palette);
  if (scene.waiting && scene.score === 0) drawTitle(display);
}

function drawRoom(ctx: Ctx, room: Room, left: number, right: number, top: number, viewH: number): void {
  const p = paletteFor(room.index, room.dark);
  const x0 = Math.max(room.x0, left - 20);
  const x1 = Math.min(room.x1, right + 20);
  const y0 = top - 20;
  const y1 = top + viewH + 20;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0 + 0.5, y1 - y0);
  ctx.clip();
  ctx.fillStyle = p.wall;
  ctx.fillRect(x0, y0, x1 - x0 + 1, y1 - y0);

  // Background shapes scroll slightly slower than the room for depth.
  const shift = left * 0.25;
  const spacing = 430;
  const first = Math.floor((left - shift) / spacing) - 1;
  const last = Math.ceil((right - shift) / spacing) + 1;
  for (let i = first; i <= last; i++) {
    drawDecor(ctx, i * spacing + shift, decorFor(room.theme, i), p);
  }

  ctx.fillStyle = p.floor;
  ctx.fillRect(x0, y0, x1 - x0 + 1, CEILING - y0);
  ctx.fillRect(x0, FLOOR, x1 - x0 + 1, y1 - FLOOR);
  ctx.restore();
}

/** Each theme has its own background shapes. */
function decorFor(theme: Theme, i: number): number {
  const kinds = { living: [0, 2, 1, 4, 3], bedroom: [6, 1, 0, 3], workshop: [5, 3, 7], kitchen: [8, 0, 5, 3] }[theme];
  return kinds[((i % kinds.length) + kinds.length) % kinds.length]!;
}

function drawDecor(ctx: Ctx, x: number, kind: number, p: Palette): void {
  ctx.fillStyle = p.decor;
  switch (kind) {
    case 0: // Window with a sun and a hill.
      ctx.save();
      box(ctx, x, 150, 190, 230, 95);
      ctx.fillStyle = p.decor2;
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = p.decor;
      circle(ctx, x + 125, 235, 32);
      circle(ctx, x + 50, 420, 105);
      ctx.restore();
      break;
    case 1: // Pictures.
      box(ctx, x, 170, 110, 140, 8);
      ctx.fill();
      box(ctx, x + 140, 210, 80, 80, 8);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 55, 240, 30);
      polygon(ctx, [[x + 155, 275], [x + 180, 228], [x + 205, 275]]);
      break;
    case 2: // Plant.
      polygon(ctx, [[x + 40, 580], [x + 130, 580], [x + 116, FLOOR], [x + 54, FLOOR]]);
      ctx.fillStyle = p.decor2;
      for (const a of [-0.8, -0.3, 0.25, 0.75]) {
        ctx.beginPath();
        ctx.ellipse(x + 85 + Math.sin(a) * 85, 580 - Math.cos(a) * 85, 24, 85, a, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 3: // Clock.
      circle(ctx, x + 80, 230, 62);
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      line(ctx, [[x + 80, 192], [x + 80, 230], [x + 106, 246]]);
      break;
    case 5: // Shelf of paint tins.
      box(ctx, x, 300, 260, 14, 7);
      ctx.fill();
      for (const [cx, cw, ch] of [[18, 62, 74], [96, 48, 52], [160, 74, 96]] as const) {
        ctx.fillStyle = p.decor;
        box(ctx, x + cx, 300 - ch, cw, ch, 6);
        ctx.fill();
        ctx.fillStyle = p.decor2;
        ctx.fillRect(x + cx, 300 - ch * 0.68, cw, ch * 0.36);
      }
      break;
    case 8: // Pans on a rail.
      box(ctx, x, 150, 270, 10, 5);
      ctx.fill();
      for (const [px, r] of [[45, 40], [138, 30], [220, 36]] as const) {
        ctx.fillStyle = p.decor;
        ctx.fillRect(x + px - 5, 156, 10, 66);
        circle(ctx, x + px, 216 + r, r);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + px, 216 + r, r * 0.68);
      }
      break;
    case 6: // Night window: moon and stars.
      circle(ctx, x + 105, 240, 100);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 105, 240, 46);
      ctx.fillStyle = p.decor;
      circle(ctx, x + 126, 226, 40);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 48, 205, 6);
      circle(ctx, x + 160, 290, 6);
      circle(ctx, x + 60, 295, 4);
      break;
    case 7: { // Gears.
      for (const [gx, gy, gr] of [[80, 250, 56], [172, 316, 38]] as const) {
        ctx.fillStyle = p.decor;
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          circle(ctx, x + gx + Math.cos(a) * gr, gy + Math.sin(a) * gr, gr * 0.22);
        }
        circle(ctx, x + gx, gy, gr);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + gx, gy, gr * 0.35);
      }
      break;
    }
    default: // Arch.
      ctx.beginPath();
      ctx.arc(x + 100, 440, 100, Math.PI, 0);
      ctx.lineTo(x + 200, FLOOR);
      ctx.lineTo(x, FLOOR);
      ctx.fill();
  }
}

/** Flat rings of light, for things that glow in the dark. */
function drawGlow(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.07;
  for (const size of [1, 0.72, 0.45]) circle(ctx, x, y, r * size);
  ctx.restore();
}

/** Puffs drifting up and away from a kettle. */
function drawSteam(ctx: Ctx, f: Fan, time: number): void {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.12;
  ctx.fillRect(f.x, f.y, f.w, f.h);
  for (let i = 0; i < 9; i++) {
    const u = (time * 0.45 + i * 0.381) % 1;
    const drift = 0.1 + u * (0.25 + (i % 3) * 0.28);
    ctx.globalAlpha = 0.6 * Math.sin(u * Math.PI);
    circle(ctx, f.x + drift * f.w, f.y + (1 - u) * f.h, 8 + u * 22);
  }
  ctx.restore();
}

function drawToast(ctx: Ctx, t: Toaster, worldTime: number, dark: boolean): void {
  for (const pose of toastPoses(t, worldTime)) {
    if (dark) drawGlow(ctx, pose.x, pose.y, 44, '#ffb347');
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.angle);
    ctx.fillStyle = '#8a4b20';
    box(ctx, -19, -20, 38, 40, [14, 14, 6, 6]);
    ctx.fill();
    ctx.fillStyle = '#f0b768';
    box(ctx, -13, -14, 26, 29, [9, 9, 3, 3]);
    ctx.fill();
    ctx.restore();
  }
}

/** The slots glow as the toast is about to pop. */
function drawToasterGlow(ctx: Ctx, t: Toaster, worldTime: number): void {
  const heat = toasterHeat(t, worldTime);
  if (heat === 0) return;
  const rattle = Math.sin(worldTime * 70) * 2 * heat;
  ctx.save();
  ctx.fillStyle = '#ff6b35';
  ctx.globalAlpha = heat;
  box(ctx, t.x - 29 + rattle, t.y - 4, 58, 8, 4);
  ctx.fill();
  ctx.restore();
  drawGlow(ctx, t.x, t.y, 30 + heat * 40, '#ff6b35');
}

function drawStove(ctx: Ctx, s: Stove, p: Palette, worldTime: number, time: number, dark: boolean): void {
  const height = flameHeight(s, worldTime);
  const heat = sizzle(s, worldTime);
  ctx.save();
  ctx.lineCap = 'round';
  if (height > 0) {
    drawGlow(ctx, s.x, s.y - height * 0.45, dark ? 260 : 150, '#ffb703');
    const layers = [['#e63946', 1, 36], ['#ff7b00', 0.76, 26], ['#ffd60a', 0.48, 15]] as const;
    for (const [color, tall, wide] of layers) {
      const tip = s.x + Math.sin(time * 17 + wide) * 9;
      const top = s.y - height * tall;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(s.x - wide * 0.7, s.y);
      ctx.bezierCurveTo(s.x - wide * 1.5, s.y - height * tall * 0.45, tip - wide * 0.5, top + height * 0.25, tip, top);
      ctx.bezierCurveTo(tip + wide * 0.5, top + height * 0.25, s.x + wide * 1.5, s.y - height * tall * 0.45, s.x + wide * 0.7, s.y);
      ctx.fill();
    }
  } else if (!dark) {
    // Rising heat.
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.13;
    ctx.fillRect(s.x - STOVE_DRAFT / 2, 130, STOVE_DRAFT, s.y - 130);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const u = (time * 0.7 + i * 0.381) % 1;
      const y = s.y - 20 - u * (s.y - 230);
      ctx.globalAlpha = 0.75 * Math.sin(u * Math.PI);
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) {
        const yy = y - k * 10;
        ctx.lineTo(s.x + (i - 2) * 30 + Math.sin(yy * 0.045 + i) * 9, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Little flames and spits of oil warn of the next burst.
  if (heat > 0) {
    ctx.fillStyle = '#ff7b00';
    for (let i = -2; i <= 2; i++) {
      const h = (12 + 22 * heat) * (0.6 + 0.4 * Math.sin(time * 26 + i * 2));
      polygon(ctx, [[s.x + i * 15 - 7, s.y], [s.x + i * 15, s.y - h], [s.x + i * 15 + 7, s.y]]);
    }
  }
  ctx.fillStyle = p.solid;
  box(ctx, s.x - 48, s.y - 2, 96, 18, [3, 3, 9, 9]);
  ctx.fill();
  box(ctx, s.x + 40, s.y + 1, 58, 8, 4);
  ctx.fill();
  ctx.restore();
}

const SHIRTS = ['#2a9d8f', '#ef476f', '#ffd166', '#3a6ea5', '#f4803c'];
const SKINS = ['#f6c9a4', '#c98d5f', '#8a5535', '#ffdcc0', '#a86b43'];
const HAIR = ['#2b1d1a', '#7a3e1d', '#e0a030', '#1d2440', '#b7472a'];

/** Splits a look into independent features. */
const features = (look: number) => ({
  skin: SKINS[look % 5]!,
  hair: HAIR[Math.floor(look / 5) % 5]!,
  style: Math.floor(look / 25) % 3,
  shirt: SHIRTS[Math.floor(look / 75) % 5]!,
});

const TROUSERS = ['#2f3e63', '#6b4a3a', '#4a5759', '#5b3a6b'];

function drawPersonBody(ctx: Ctx, person: Person, dark: boolean, plane: Plane, worldTime: number): void {
  const shade = (color: string) => (dark ? blend(color, '#0a0d22', 0.84) : color);
  const look = features(person.look);
  const skin = shade(look.skin);
  const hair = shade(look.hair);
  const headY = person.y - 95;
  const alert = personPose(person).phase !== 'rest';
  const walking = person.walk > 0 && person.t < 0;
  const stride = walking ? Math.sin(worldTime * 7) * 17 : 0;
  // Sitting, the legs hang from the stool; standing, they start at the hip.
  const hip = person.standing ? person.y + 78 : FLOOR - 62;
  const foot = person.standing ? FLOOR - 7 : FLOOR - 14;
  ctx.save();
  ctx.translate(person.x, walking ? -Math.abs(Math.cos(worldTime * 7)) * 3 : 0);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const footX = side * 13 + side * stride;
    ctx.strokeStyle = shade(TROUSERS[person.look % 4]!);
    ctx.lineWidth = 22;
    line(ctx, [[side * 13, hip], [footX, foot - 10]]);
    ctx.fillStyle = shade('#1f2233');
    box(ctx, footX - 19, foot - 6, 31, 13, [9, 6, 3, 3]);
    ctx.fill();
  }
  ctx.fillStyle = shade(TROUSERS[person.look % 4]!);
  box(ctx, -37, person.y + 30, 74, hip + 10 - (person.y + 30), [0, 0, 14, 14]);
  ctx.fill();
  // Long hair falls behind the head.
  ctx.fillStyle = hair;
  if (look.style === 0) {
    box(ctx, -38, headY - 26, 76, 74, [34, 34, 14, 14]);
    ctx.fill();
  }
  ctx.fillStyle = shade(look.shirt);
  box(ctx, -40, person.y - 62, 80, 112, [28, 28, 8, 8]);
  ctx.fill();
  ctx.fillStyle = skin;
  box(ctx, -10, person.y - 74, 20, 20, 6);
  ctx.fill();
  circle(ctx, 0, headY, 33);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, headY - 3, 34, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(10, headY - 22, -33, headY - 5);
  ctx.fill();
  if (look.style === 1) circle(ctx, 6, headY - 40, 14);

  // The eyes follow the plane, or stay on the phone.
  const angle = person.grabs ? Math.atan2(plane.y - headY, plane.x - person.x) : 2.3;
  for (const x of [-12, 11]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, headY + 2, alert ? 8.5 : 7);
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, x + Math.cos(angle) * 3.5, headY + 2 + Math.sin(angle) * 3.5, 3.6);
  }
  ctx.fillStyle = shade('#7a2331');
  ctx.beginPath();
  if (alert) ctx.ellipse(0, headY + 19, 7, 6, 0, 0, Math.PI * 2);
  else ctx.arc(0, headY + 14, 7, 0, Math.PI);
  ctx.fill();
  ctx.restore();
}

function drawPersonArm(ctx: Ctx, person: Person, p: Palette, dark: boolean): void {
  const pose = personPose(person);
  const shoulder = { x: person.x + (pose.phase === 'windup' ? 26 : -10), y: person.y - 38 };
  const { handX, handY } = pose;
  ctx.save();
  ctx.lineCap = 'round';
  // A dark edge separates the sleeve from the shirt.
  const look = features(person.look);
  const sleeve = dark ? blend(look.shirt, '#0a0d22', 0.84) : look.shirt;
  const bend = pose.phase === 'grab' ? 0 : 26;
  for (const [color, width] of [[p.solid, 24], [sleeve, 17]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.quadraticCurveTo((shoulder.x + handX) / 2 + bend, (shoulder.y + handY) / 2 + bend / 2, handX, handY);
    ctx.stroke();
  }
  if (!person.grabs) {
    // Absorbed in a phone.
    ctx.fillStyle = p.solid;
    box(ctx, handX - 12, handY - 34, 17, 32, 4);
    ctx.fill();
    ctx.fillStyle = '#a5e8ff';
    ctx.fillRect(handX - 3, handY - 30, 5, 23);
    if (dark) drawGlow(ctx, handX + 6, handY - 20, 60, '#a5e8ff');
  }
  const angle = Math.atan2(handY - shoulder.y, handX - shoulder.x);
  const open = pose.phase === 'windup' || pose.phase === 'grab' ? 0.55 : 0.2;
  const skin = dark ? blend(look.skin, '#0a0d22', 0.55) : look.skin;
  // Outlined, because a grabbing hand must show up against any wall.
  for (const [color, grow] of [[p.solid, 3], [skin, 0]] as const) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 7 + grow * 2;
    circle(ctx, handX, handY, 14 + grow);
    for (const finger of [-1.5, -0.5, 0.5, 1.5]) {
      const a = angle + finger * open;
      line(ctx, [[handX, handY], [handX + Math.cos(a) * 24, handY + Math.sin(a) * 24]]);
    }
  }
  ctx.restore();
}

function drawPullCord(ctx: Ctx, c: PullCord, p: Palette, worldTime: number, time: number, dark: boolean): void {
  const since = worldTime - c.pulledAt;
  const kick = since < 1.2 ? Math.sin(since * 14) * 26 * (1 - since / 1.2) : Math.sin(time * 1.7 + c.x) * 3;
  ctx.save();
  ctx.strokeStyle = dark ? '#ffffff' : p.solid;
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(c.x, c.top);
  ctx.quadraticCurveTo(c.x, (c.top + c.bottom) / 2, c.x + kick, c.bottom - 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = p.bright;
  circle(ctx, c.x + kick, c.bottom - 4, 12);
  ctx.fillStyle = '#ffffff';
  circle(ctx, c.x + kick, c.bottom - 4, 6);
  if (dark) drawGlow(ctx, c.x + kick, c.bottom - 4, 34, '#ffffff');
  ctx.restore();
}

function drawVent(ctx: Ctx, v: Vent, p: Palette, time: number, dark: boolean): void {
  if (dark) {
    // Only the grille shows, so you can still work out where the lift is.
    ctx.fillStyle = p.solid;
    box(ctx, v.x, FLOOR - 4, v.w, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#7d88c9';
    for (let x = v.x + 14; x < v.x + v.w - 14; x += 18) ctx.fillRect(x, FLOOR, 9, 5);
    return;
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  const count = Math.round(v.w / 34);
  const travel = FLOOR - CEILING - 40;
  for (let i = 0; i < count; i++) {
    const x = v.x + ((i + 0.5) * v.w) / count;
    const u = (time * 0.55 + i * 0.381) % 1;
    const y = FLOOR - 10 - u * travel;
    ctx.globalAlpha = 0.75 * Math.sin(u * Math.PI);
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const yy = y + k * 11;
      if (yy > FLOOR - 4) break;
      const xx = x + Math.sin(yy * 0.028 + i) * 9;
      if (k === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(v.x, CEILING, v.w, FLOOR - CEILING);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.solid;
  box(ctx, v.x, FLOOR - 4, v.w, 14, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let x = v.x + 14; x < v.x + v.w - 14; x += 18) ctx.fillRect(x, FLOOR, 9, 5);
  ctx.restore();
}

/** Streaks of moving air from a fan. */
function drawAir(ctx: Ctx, f: Fan, power: number, time: number): void {
  if (power === 0) return;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.13 * power;
  ctx.fillRect(f.x, f.y, f.w, f.h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  const down = f.up < 0;
  const count = down ? 7 : 6;
  for (let i = 0; i < count; i++) {
    const u = (time * (down ? 0.9 : 1.1) + i * 0.381) % 1;
    const across = (i + 0.5) / count;
    ctx.globalAlpha = 0.8 * power * Math.sin(u * Math.PI);
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const along = k * 9;
      const wave = Math.sin(along * 0.05 + i) * 7;
      if (down) ctx.lineTo(f.x + across * f.w + wave, f.y + u * (f.h - 72) + along);
      else {
        const travel = (f.push > 0 ? u : 1 - u) * (f.w - 72);
        ctx.lineTo(f.x + travel + along, f.y + across * f.h + wave);
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawVacuum(ctx: Ctx, v: Vacuum, p: Palette, worldTime: number, time: number, dark: boolean): void {
  const x = vacuumX(v, worldTime);
  const forward = vacuumX(v, worldTime + 0.05) >= x ? 1 : -1;
  ctx.save();
  // Its draft, fading out towards the top.
  const top = 200;
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = dark ? 0 : 0.14;
  ctx.fillRect(x - VACUUM_DRAFT / 2, top, VACUUM_DRAFT, FLOOR - top);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  for (let i = 0; i < (dark ? 0 : 5); i++) {
    const u = (time * 0.9 + i * 0.381) % 1;
    const y = FLOOR - 30 - u * (FLOOR - 100 - top);
    ctx.globalAlpha = 0.85 * Math.sin(u * Math.PI);
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) {
      const yy = y - k * 10;
      ctx.lineTo(x + (i - 2) * 28 + Math.sin(yy * 0.03 + i) * 8, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.solid;
  box(ctx, x - VACUUM_WIDTH / 2, FLOOR - VACUUM_HEIGHT, VACUUM_WIDTH, VACUUM_HEIGHT - 3, [13, 13, 5, 5]);
  ctx.fill();
  ctx.fillStyle = p.accent;
  ctx.fillRect(x - VACUUM_WIDTH / 2, FLOOR - 11, VACUUM_WIDTH, 4);
  ctx.fillStyle = Math.sin(time * 8) > 0 ? p.bright : '#ffffff';
  circle(ctx, x + forward * 30, FLOOR - 17, 4);
  ctx.restore();
}

function drawBed(ctx: Ctx, b: Bed, p: Palette, worldTime: number): void {
  const since = worldTime - b.hitAt;
  const squash = since < 0.6 ? Math.sin(since * 22) * 14 * (1 - since / 0.6) : 0;
  const y = b.y + squash;
  if (b.kind === 'beanbag') {
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(b.x + 16, FLOOR);
    ctx.bezierCurveTo(b.x - 22, FLOOR - 40, b.x + 14, y, b.x + b.w * 0.42, y);
    ctx.bezierCurveTo(b.x + b.w - 14, y, b.x + b.w + 22, FLOOR - 40, b.x + b.w - 16, FLOOR);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x + b.w * 0.42, y + 6);
    ctx.quadraticCurveTo(b.x + b.w * 0.62, y + 26, b.x + b.w * 0.6, FLOOR - 16);
    ctx.stroke();
    return;
  }
  if (b.kind === 'trampoline') {
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    line(ctx, [[b.x + 20, b.y + 8], [b.x + 34, FLOOR - 5]]);
    line(ctx, [[b.x + b.w - 20, b.y + 8], [b.x + b.w - 34, FLOOR - 5]]);
    ctx.strokeStyle = p.bright;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(b.x + 12, b.y + 6);
    ctx.quadraticCurveTo(b.x + b.w / 2, b.y + 10 + squash * 3, b.x + b.w - 12, b.y + 6);
    ctx.stroke();
    ctx.fillStyle = p.accent;
    circle(ctx, b.x + 12, b.y + 7, 12);
    circle(ctx, b.x + b.w - 12, b.y + 7, 12);
    return;
  }
  ctx.fillStyle = p.solid;
  ctx.fillRect(b.x + 14, FLOOR - 16, 14, 16);
  ctx.fillRect(b.x + b.w - 28, FLOOR - 16, 14, 16);
  if (b.kind === 'bed') {
    box(ctx, b.x, FLOOR - 40, b.w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    box(ctx, b.x + 4, y, b.w - 8, FLOOR - 36 - y, 16);
    ctx.fill();
    // Quilt, leaving the pillow end white.
    ctx.fillStyle = p.accent;
    box(ctx, b.x + 4, y, b.w - 90, FLOOR - 28 - y, [16, 4, 4, 4]);
    ctx.fill();
    ctx.fillStyle = p.bright;
    for (let x = b.x + 34; x < b.x + b.w - 110; x += 44) circle(ctx, x, y + 26, 7);
  } else {
    box(ctx, b.x, y, b.w, FLOOR - 12 - y, 24);
    ctx.fill();
    ctx.fillStyle = p.accent;
    const seats = b.kind === 'armchair' ? 1 : 3;
    const cushion = (b.w - 32 - (seats - 1) * 4) / seats;
    for (let i = 0; i < seats; i++) {
      box(ctx, b.x + 16 + i * (cushion + 4), y + 6, cushion, 58, 14);
      ctx.fill();
    }
  }
}

function drawSwing(ctx: Ctx, s: Swing, p: Palette, worldTime: number, dark: boolean): void {
  const pose = swingPose(s, worldTime);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[s.x, CEILING], [pose.x, pose.y]]);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(-pose.angle);
  const r = SWING_RADIUS;
  if (!dark) {
    drawGlow(ctx, 0, r - 10, 85, '#fff3bf');
    ctx.fillStyle = '#fff3bf';
    circle(ctx, 0, r - 18, 17);
  }
  // A dome shade with a rim.
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(0, r - 20, r + 3, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = p.solid;
  box(ctx, -r - 7, r - 24, r * 2 + 14, 10, 5);
  ctx.fill();
  box(ctx, -11, -r + 10, 22, 16, 5);
  ctx.fill();
  ctx.restore();
}

function drawBird(ctx: Ctx, b: Bird, p: Palette, time: number): void {
  const pose = birdPose(b);
  // The perch is a pale ring: background, not an obstacle.
  ctx.strokeStyle = p.decor;
  ctx.lineWidth = 6;
  line(ctx, [[b.x, CEILING], [b.x, b.y - 48]]);
  ctx.beginPath();
  ctx.arc(b.x, b.y - 14, 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.lineJoin = 'round';
  const flying = pose.phase === 'fly';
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
  ctx.fillStyle = '#1b1b2f';
  circle(ctx, -19, -12, 2.2);
  ctx.restore();
}

function drawPopups(ctx: Ctx, scene: Scene, p: Palette): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = p.solid;
  ctx.fillStyle = '#ffffff';
  for (const { x, y, points, t } of scene.popups) {
    const u = (scene.time - t) / 0.9;
    ctx.globalAlpha = Math.min(1, 2 - 2 * u);
    ctx.font = `800 ${26 + points * 0.4}px ${FONT}`;
    ctx.strokeText(String(points), x, y - 80 - u * 50);
    ctx.fillText(String(points), x, y - 80 - u * 50);
  }
  ctx.restore();
}

function drawSolid(ctx: Ctx, s: Solid, p: Palette, time: number, dark: boolean): void {
  ctx.fillStyle = p.solid;
  switch (s.kind) {
    case 'table':
      // The legs are background: only the top is solid.
      ctx.fillStyle = p.decor;
      ctx.fillRect(s.x + 22, s.y + 8, 14, FLOOR - s.y - 8);
      ctx.fillRect(s.x + s.w - 36, s.y + 8, 14, FLOOR - s.y - 8);
      ctx.fillStyle = p.solid;
      box(ctx, s.x, s.y, s.w, s.h, 8);
      ctx.fill();
      break;
    case 'lamp':
      if (!dark) {
        drawGlow(ctx, s.x + s.w / 2, s.y + s.h, 90, '#fff3bf');
        ctx.fillStyle = '#fff3bf';
        circle(ctx, s.x + s.w / 2, s.y + s.h - 6, 17);
      }
      ctx.fillStyle = p.accent;
      polygon(ctx, [[s.x + 26, s.y], [s.x + s.w - 26, s.y], [s.x + s.w, s.y + s.h - 8], [s.x, s.y + s.h - 8]]);
      ctx.fillStyle = p.solid;
      box(ctx, s.x, s.y + s.h - 10, s.w, 10, 5);
      ctx.fill();
      break;
    case 'counter':
    case 'stove': {
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = p.accent;
      if (s.kind === 'stove') {
        box(ctx, s.x + 22, s.y + 38, s.w - 44, 54, 8);
        ctx.fill();
        ctx.fillStyle = p.wall;
        for (let i = 0; i < 4; i++) circle(ctx, s.x + 46 + i * 36, s.y + 22, 6);
      } else {
        const doors = Math.max(1, Math.round(s.w / 100));
        const door = (s.w - 10) / doors - 10;
        for (let i = 0; i < doors; i++) {
          box(ctx, s.x + 10 + i * (door + 10), s.y + 22, door, s.h - 34, 6);
          ctx.fill();
        }
      }
      break;
    }
    case 'toaster':
      ctx.fillStyle = p.bright;
      if (dark) ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y, s.w, s.h, [18, 18, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.solid;
      box(ctx, s.x + 10, s.y, s.w - 20, 6, 3);
      ctx.fill();
      ctx.fillRect(s.x, s.y + s.h - 8, s.w, 8);
      box(ctx, s.x - 7, s.y + 16, 12, 8, 4);
      ctx.fill();
      break;
    case 'kettle':
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(s.x + 32, s.y + 14, 22, Math.PI, 0);
      ctx.stroke();
      polygon(ctx, [[s.x + 50, s.y + 26], [s.x + 72, s.y + 4], [s.x + 78, s.y + 10], [s.x + 60, s.y + 46]]);
      ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y + 12, 64, s.h - 12, [26, 26, 8, 8]);
      ctx.fill();
      ctx.fillStyle = p.solid;
      ctx.fillRect(s.x, s.y + s.h - 8, 64, 8);
      break;
    case 'fridge':
      box(ctx, s.x, s.y, s.w, s.h, [16, 16, 0, 0]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 9, s.y + 9, s.w - 18, s.h * 0.3, 8);
      ctx.fill();
      box(ctx, s.x + 9, s.y + s.h * 0.3 + 18, s.w - 18, s.h * 0.7 - 28, 8);
      ctx.fill();
      ctx.fillStyle = dark ? p.solid : '#ffffff';
      box(ctx, s.x + 20, s.y + s.h * 0.3 - 26, 8, 26, 4);
      ctx.fill();
      box(ctx, s.x + 20, s.y + s.h * 0.3 + 32, 8, 44, 4);
      ctx.fill();
      break;
    case 'seat':
      box(ctx, s.x, s.y, s.w, 14, 6);
      ctx.fill();
      ctx.fillRect(s.x + 6, s.y + 8, 10, s.h - 8);
      ctx.fillRect(s.x + s.w - 16, s.y + 8, 10, s.h - 8);
      break;
    case 'crate':
      box(ctx, s.x + 1, s.y + 1, s.w - 2, s.h - 2, 6);
      ctx.fill();
      ctx.fillStyle = p.accent;
      for (let i = 0; i < 3; i++) ctx.fillRect(s.x + 9, s.y + 10 + i * 19, s.w - 18, 14);
      break;
    case 'cabinet': {
      box(ctx, s.x, s.y, s.w, s.h, s.y === CEILING ? [0, 0, 10, 10] : [10, 10, 0, 0]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      const door = (s.w - 36) / 2;
      for (const x of [s.x + 12, s.x + 24 + door]) {
        box(ctx, x, s.y + 12, door, s.h - 24, 6);
        ctx.fill();
      }
      ctx.fillStyle = p.bright;
      for (const x of [-14, 14]) circle(ctx, s.x + s.w / 2 + x, s.y + s.h / 2, 5);
      break;
    }
    case 'blades': {
      // Seen from the side, turning blades grow and shrink.
      const middle = s.x + s.w / 2;
      ctx.fillStyle = p.accent;
      for (const offset of [0, Math.PI / 2]) {
        const reach = Math.max(14, Math.abs(Math.cos(time * 11 + offset)) * (s.w / 2));
        box(ctx, middle - reach, s.y + 2, reach * 2, 11, 5);
        ctx.fill();
      }
      ctx.fillStyle = p.solid;
      box(ctx, middle - 24, s.y - 8, 48, 28, 12);
      ctx.fill();
      break;
    }
    case 'fan': {
      const r = s.w / 2;
      const x = s.x + r;
      const y = s.y + r;
      ctx.fillRect(x - 6, y, 12, r + 14);
      circle(ctx, x, y, r);
      ctx.fillStyle = p.accent;
      for (let i = 0; i < 3; i++) {
        const a = time * 13 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 19, y + Math.sin(a) * 19, 18, 11, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      circle(ctx, x, y, 7);
      break;
    }
    case 'bookcase': {
      box(ctx, s.x, s.y, s.w, s.h, [10, 10, 0, 0]);
      ctx.fill();
      const colors = [p.accent, p.bright, p.wall];
      for (let y = s.y + 14, row = 0; y + 62 < FLOOR; y += 72, row++) {
        for (let x = s.x + 14, i = 0; x + 13 <= s.x + s.w - 12; x += 17, i++) {
          const h = 38 + ((i * 5 + row * 3) % 4) * 6;
          ctx.fillStyle = colors[(i + row) % 3]!;
          ctx.fillRect(x, y + 58 - h, 13, h);
        }
      }
      break;
    }
    default:
      ctx.fillRect(s.x, s.y, s.w, s.h);
      if (s.kind === 'wall') {
        // Trim marks the opening.
        ctx.fillStyle = p.accent;
        const y = s.y === CEILING ? s.y + s.h - 12 : s.y;
        ctx.fillRect(s.x, y, s.w, 12);
      }
  }
}

function drawBug(ctx: Ctx, kind: BugKind, at: { x: number; y: number }, p: Palette, dark: boolean, time: number): void {
  const flap = Math.sin(time * (kind === 'moth' ? 16 : 45) + at.x * 0.01);
  ctx.save();
  ctx.translate(at.x, at.y);
  if (kind === 'dragonfly') {
    drawGlow(ctx, 0, 0, 54, dark ? p.bright : '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.85;
    for (const [wx, tilt] of [[-6, -0.5], [5, 0.2]] as const) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(wx, side * 16, 6, 19 + flap * 3, side * tilt, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const [color, grow] of [['#1b1b2f', 2.5], [p.bright, 0]] as const) {
      ctx.fillStyle = color;
      box(ctx, -10 - grow, -4 - grow, 46 + grow * 2, 8 + grow * 2, 4 + grow);
      ctx.fill();
      circle(ctx, -8, 0, 8 + grow);
    }
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, -12, -2, 3);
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
  for (const [color, grow] of [['#1b1b2f', 2.5], [p.bright, 0]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, (moth ? 6 : 12) + grow, (moth ? 12 : 9) + grow, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (dark) {
    ctx.fillStyle = '#ffe066';
    circle(ctx, moth ? 0 : 7, moth ? 7 : 1, 7);
  }
  ctx.fillStyle = '#1b1b2f';
  if (moth) {
    circle(ctx, -3, -7, 2.2);
    circle(ctx, 3, -7, 2.2);
  } else {
    circle(ctx, -8, -2, 3);
  }
  ctx.restore();
}

const TONGUE_SECONDS = 0.24;

/** Snaps out to where the bug was, then brings it back. */
function drawTongue(ctx: Ctx, scene: Scene, p: Palette, dark: boolean): void {
  const caught = scene.popups.at(-1);
  if (!caught) return;
  const u = (scene.time - caught.t) / TONGUE_SECONDS;
  if (u >= 1) return;
  const mouth = mouthOf(scene.run.plane);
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

const FROG = '#58b368';
const FROG_DARK = '#1f5c36';
const FROG_BELLY = '#c5e8a0';

interface FrogMood {
  /** -1 leaning back to 1 leaning forward. */
  lean: number;
  scared: boolean;
  /** 1 just after eating, fading to 0. */
  full: number;
  open: boolean;
  dizzy: boolean;
  time: number;
}

/** The frog, sitting with its feet at the origin and facing right. */
function drawFrog(ctx: Ctx, mood: FrogMood): void {
  const { lean, full, time } = mood;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The whole frog is drawn twice: first slightly larger, as its outline.
  const headX = 7 + lean * 4;
  const headY = -23 + Math.abs(lean) * 2;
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
  line(ctx, [[1, -11], [10, -1]]);
  ctx.strokeStyle = FROG;
  ctx.lineWidth = 4;
  line(ctx, [[1, -11], [10, -1]]);

  const blink = !mood.scared && time % 3.4 < 0.12;
  for (const x of [headX - 5, headX + 7]) {
    const y = headY - 10;
    if (mood.dizzy || blink) {
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2.2;
      line(ctx, [[x - 4, y - (mood.dizzy ? 3 : 0)], [x + 4, y + (mood.dizzy ? 3 : 0)]]);
      if (mood.dizzy) line(ctx, [[x - 4, y + 3], [x + 4, y - 3]]);
      continue;
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y, eye - 1);
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, x + 1.6, y - lean, mood.scared ? 2 : 3);
  }
  ctx.fillStyle = '#ff9aa8';
  if (full > 0) circle(ctx, headX + 1, headY + 3, 4 * full);
  ctx.strokeStyle = FROG_DARK;
  ctx.fillStyle = '#7a2331';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (mood.scared || mood.open) {
    ctx.ellipse(headX + 6, headY + 3, 4, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(headX - 4, headY + 2);
    ctx.quadraticCurveTo(headX + 5, headY + 8, headX + 12, headY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCat(ctx: Ctx, cat: Cat, p: Palette, worldTime: number, time: number): void {
  const pose = catPose(cat, worldTime);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.fillStyle = p.cat;
  ctx.strokeStyle = p.cat;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let headX = -4;
  let headY = -60;
  if (pose.phase === 'sit') {
    const swish = Math.sin(time * 3 + cat.x) * 12;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(14, -7);
    ctx.bezierCurveTo(52, -4, 52, -34, 42 + swish, -48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.bezierCurveTo(-24, -40, -16, -58, 0, -58);
    ctx.bezierCurveTo(20, -54, 30, -24, 27, 0);
    ctx.fill();
  } else if (pose.phase === 'crouch') {
    const wiggle = Math.sin(time * 38) * 3;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(30, -14);
    ctx.quadraticCurveTo(56, -20, 56 + wiggle, -46);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6 + wiggle, -17, 36, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    headX = -28;
    headY = -26;
  } else {
    ctx.translate(0, -24);
    ctx.rotate((0.5 - pose.u) * 1.5);
    ctx.lineWidth = 12;
    line(ctx, [[-22, 4], [-50, -8]]);
    line(ctx, [[-20, 8], [-46, 14]]);
    line(ctx, [[22, 6], [46, 20]]);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(28, -4);
    ctx.quadraticCurveTo(52, -10, 62, 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    headX = -32;
    headY = -13;
  }

  ctx.translate(headX, headY);
  circle(ctx, 0, 0, 20);
  polygon(ctx, [[-19, -5], [-17, -31], [-2, -17]]);
  polygon(ctx, [[19, -5], [17, -31], [2, -17]]);
  const alert = pose.phase !== 'sit';
  ctx.fillStyle = p.bright;
  for (const x of [-10, 5]) {
    ctx.beginPath();
    ctx.ellipse(x, -1, 4.5, alert ? 6.5 : 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlane(ctx: Ctx, scene: Scene, bob: number): void {
  const { time } = scene;
  const { plane } = scene.run;
  const sinceCatch = time - (scene.popups.at(-1)?.t ?? -9);
  ctx.save();
  ctx.translate(plane.x, plane.y + bob);
  ctx.rotate(-plane.angle + (plane.stalled ? Math.sin(time * 40) * 0.07 : 0));
  drawFrog(ctx, {
    lean: Math.max(-1, Math.min(1, plane.angle * 1.8)),
    scared: plane.stalled,
    full: sinceCatch > TONGUE_SECONDS ? Math.max(0, 1 - (sinceCatch - TONGUE_SECONDS) / 0.5) : 0,
    open: sinceCatch < TONGUE_SECONDS,
    dizzy: false,
    time,
  });
  ctx.lineJoin = 'round';
  // A thin dark edge keeps white paper readable on every wall colour.
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 5;
  const wing: Point[] = [[31, 0], [-27, -17], [-15, 1]];
  const keel: Point[] = [[31, 0], [-15, 1], [-20, 14]];
  outline(ctx, wing);
  outline(ctx, keel);
  ctx.fillStyle = '#ffffff';
  polygon(ctx, wing);
  ctx.fillStyle = '#c3cee0';
  polygon(ctx, keel);
  ctx.restore();
}

function drawCrumple(ctx: Ctx, pose: { x: number; y: number; angle: number }, time: number): void {
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  const ball: Point[] = [[-15, -6], [-5, -16], [9, -13], [16, -1], [10, 13], [-4, 15], [-16, 7]];
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  outline(ctx, ball);
  ctx.fillStyle = '#ffffff';
  polygon(ctx, ball);
  ctx.fillStyle = '#c3cee0';
  polygon(ctx, [[-5, -16], [2, 0], [-16, 7], [-15, -6]]);
  polygon(ctx, [[16, -1], [2, 0], [10, 13]]);
  ctx.restore();
  // The frog clings on top, dazed.
  ctx.save();
  ctx.translate(pose.x, pose.y - 12);
  ctx.rotate(Math.sin(time * 9) * 0.12);
  drawFrog(ctx, { lean: 0, scared: false, full: 0, open: false, dizzy: true, time });
  ctx.restore();
}

function drawTrail(ctx: Ctx, trail: { x: number; y: number }[]): void {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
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

/** Wordless "press": a fingertip pushing down, with ripples. */
function drawHint(ctx: Ctx, x: number, y: number, time: number): void {
  const u = (time * 0.8) % 1;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.globalAlpha = 1 - u;
  ctx.beginPath();
  ctx.arc(x, y, 18 + u * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  circle(ctx, x, y, 17 - Math.sin(u * Math.PI) * 4);
  ctx.restore();
}

function drawTitle({ ctx, width, height, safe }: Display): void {
  const size = Math.min(76, width / 7.5);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${size}px ${FONT}`;
  const y = safe.top + Math.max(size * 1.5, height * 0.2);
  ctx.strokeStyle = FROG_DARK;
  ctx.lineWidth = size * 0.22;
  ctx.strokeText('Froggy Flight', width / 2, y);
  ctx.fillStyle = '#d9f99d';
  ctx.fillText('Froggy Flight', width / 2, y);
  ctx.restore();
}

function drawScore({ ctx, width, safe }: Display, scene: Scene, p: Palette): void {
  const x = width / 2;
  const y = safe.top + 18;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Outlined, so it stays readable over any room.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = p.solid;
  ctx.fillStyle = '#ffffff';
  const ended = scene.crashTime !== null;
  if (!scene.waiting || scene.score > 0) {
    ctx.font = `800 ${ended ? 60 : 40}px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeText(String(scene.score), x, y);
    ctx.fillText(String(scene.score), x, y);
  }
  if (!ended && !scene.waiting && scene.run.streak > 0) {
    // One little fly per bug in the streak.
    const count = Math.min(scene.run.streak, MAX_STREAK);
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * 24;
      ctx.fillStyle = p.solid;
      circle(ctx, px, y + 57, 11);
      ctx.fillStyle = '#ffffff';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(px + side * 4, y + 53, 3, 5.5, side * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.bright;
      circle(ctx, px, y + 59, 4.5);
    }
    ctx.strokeStyle = p.solid;
  }
  if ((ended || scene.waiting) && scene.best > 0) {
    const by = y + (ended ? 72 : 0);
    ctx.font = `700 24px ${FONT}`;
    ctx.lineWidth = 6;
    const text = String(scene.best);
    const flagX = x - ctx.measureText(text).width / 2 - 14;
    ctx.strokeText(text, x + 8, by);
    ctx.fillText(text, x + 8, by);
    // A pennant marks the best score.
    const flag: Point[] = [[flagX - 8, by], [flagX + 9, by + 7], [flagX - 8, by + 14], [flagX - 8, by + 23]];
    ctx.lineWidth = 7;
    outline(ctx, flag);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    outline(ctx, flag);
    polygon(ctx, flag.slice(0, 3));
  }
}

type Point = [number, number];

function tracePath(ctx: Ctx, points: Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
}

function polygon(ctx: Ctx, points: Point[]): void {
  tracePath(ctx, points);
  ctx.fill();
}

function outline(ctx: Ctx, points: Point[]): void {
  tracePath(ctx, points);
  ctx.closePath();
  ctx.stroke();
}

function line(ctx: Ctx, points: Point[]): void {
  tracePath(ctx, points);
  ctx.stroke();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[]): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
