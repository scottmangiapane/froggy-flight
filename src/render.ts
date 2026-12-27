import type { Display } from './display.ts';
import { blend, paletteFor, type Palette } from './palettes.ts';
import type { Plane } from './plane.ts';
import { type Catch, MAX_STREAK, mouthOf, type Run } from './run.ts';
import { flameHeight, personPose, roomAt, sizzle, STOVE_DRAFT, toasterHeat, toastPoses } from './world.ts';
import { gustPower, gustWarning, lightning, SEAT, stoveHeat } from './world.ts';
import type { Person, PullCord, Storm, Stove, Toaster } from './world.ts';
import { birdPose, type BugKind, bugPose, CEILING, catPose, fanPower, FLOOR, VACUUM_DRAFT, VACUUM_HEIGHT } from './world.ts';
import { SWING_RADIUS, swingPose, VACUUM_WIDTH, vacuumX, WORLD_HEIGHT } from './world.ts';
import { athletePose, BAG, bedTop, PLATE_RADIUS, TUCKED } from './world.ts';
import type { Athlete, Bed, Bird, Bug, Plant, Cat, Swing, Fan, Room, Solid, Theme, Vacuum, Vent } from './world.ts';

type Ctx = CanvasRenderingContext2D;
/** How far something at this spot is swaying, -1 to 1. */
type Wake = (x: number, y: number) => number;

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

  // Lightning shows a dark room for a moment.
  const flash = (room: Room) =>
    world.storms.reduce(
      (most, s) => (s.x >= room.x0 && s.x < room.x1 && visible(s.x, s.x + s.w) ? Math.max(most, lightning(s, world.time)) : most),
      0,
    );
  const isDark = (room: Room) => room.dark && flash(room) < 0.3;
  const paletteAt = (x: number): Palette => {
    const room = roomAt(world, x);
    return paletteFor(room.palette, isDark(room));
  };
  const darkAt = (x: number) => isDark(roomAt(world, x));

  // Things sway as the plane goes by. Distance past them stands in for time, as
  // the plane never stops or turns back.
  const wake: Wake = (x, y) => {
    const past = plane.x - x;
    if (past < 0 || past > 900) return 0;
    const closeness = Math.max(0, 1 - Math.abs(plane.y - y) / 380);
    return Math.exp(-past / 210) * Math.sin(past / 27) * closeness;
  };
  for (const room of world.rooms) {
    if (visible(room.x0, room.x1)) drawRoom(ctx, room, isDark(room), left, right, top, viewH);
  }
  for (const s of world.storms) {
    if (visible(s.x, s.x + s.w)) drawWindow(ctx, s, paletteAt(s.x), world.time, time, darkAt(s.x), wake);
  }
  for (const p of world.plants) {
    if (visible(p.x, p.x)) drawPlant(ctx, p, paletteAt(p.x), darkAt(p.x), time, wake);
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
    if (visible(b.x, b.x + b.w)) drawBed(ctx, b, paletteAt(b.x), world.time, darkAt(b.x));
  }
  // Chairs go behind the people sitting on them.
  for (const s of world.solids) {
    if (s.kind === 'seat' && visible(s.x, s.x + s.w)) drawChair(ctx, s, paletteAt(s.x));
  }
  for (const p of world.people) {
    if (visible(p.x, p.x)) drawPersonBody(ctx, p, darkAt(p.x), plane, world.time);
  }
  for (const a of world.athletes) {
    if (visible(a.x - 160, a.x + 160)) drawAthlete(ctx, a, paletteAt(a.x), darkAt(a.x), plane, world.time);
  }
  for (const t of world.toasters) {
    if (visible(t.x, t.x)) drawToast(ctx, t, world.time, darkAt(t.x));
  }
  for (const s of world.solids) {
    if (s.kind !== 'seat' && visible(s.x, s.x + s.w)) drawSolid(ctx, s, paletteAt(s.x), time, darkAt(s.x), wake);
  }
  for (const t of world.toasters) {
    if (visible(t.x, t.x)) drawToasterGlow(ctx, t, world.time);
  }
  for (const s of world.stoves) {
    if (visible(s.x, s.x)) drawStove(ctx, s, paletteAt(s.x), world.time, time, darkAt(s.x));
  }
  for (const p of world.people) {
    if (visible(p.x - 200, p.x + 200)) drawPersonArm(ctx, p, paletteAt(p.x), darkAt(p.x), world.time);
  }
  for (const c of world.cords) {
    if (visible(c.x, c.x)) drawPullCord(ctx, c, paletteAt(c.x), world.time, time, darkAt(c.x));
  }
  for (const c of world.cats) {
    if (visible(c.x, c.x)) drawCat(ctx, c, paletteAt(c.x), world.time, time, bugNear(world.bugs, c, world.time));
  }

  for (const s of world.swings) {
    if (visible(s.x - 250, s.x + 250)) drawSwing(ctx, s, paletteAt(s.x), world.time, darkAt(s.x));
  }
  for (const b of world.birds) {
    const x = birdPose(b, world.time).x;
    if (visible(Math.min(x, b.x), Math.max(x, b.x))) drawBird(ctx, b, paletteAt(b.x), world.time, time);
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
  for (const s of world.storms) {
    if (visible(s.x, s.x + s.w)) drawGust(ctx, s, gustPower(s, world.time), time, darkAt(s.x));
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

function drawRoom(ctx: Ctx, room: Room, dark: boolean, left: number, right: number, top: number, viewH: number): void {
  const p = paletteFor(room.palette, dark);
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
  const kinds = { living: [0, 1, 4, 3], bedroom: [6, 1, 0, 3], workshop: [5, 3, 7], kitchen: [8, 0, 5, 3], gym: [9, 3, 10] }[theme];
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
    case 9: // Dumbbells on a rack.
      for (const y of [230, 310]) {
        ctx.fillStyle = p.decor;
        box(ctx, x, y, 260, 12, 6);
        ctx.fill();
        for (const dx of [20, 104, 188]) {
          ctx.fillStyle = p.decor;
          ctx.fillRect(x + dx + 8, y - 26, 38, 9);
          ctx.fillStyle = p.decor2;
          for (const end of [0, 38]) {
            box(ctx, x + dx + end, y - 42, 16, 40, 5);
            ctx.fill();
          }
        }
      }
      break;
    case 10: // Mirror.
      box(ctx, x, 130, 300, 330, 14);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x + 12, 142, 276, 306, 6);
      ctx.fill();
      ctx.fillStyle = p.wall;
      polygon(ctx, [[x + 60, 420], [x + 190, 170], [x + 222, 170], [x + 92, 420]]);
      polygon(ctx, [[x + 112, 420], [x + 242, 170], [x + 254, 170], [x + 124, 420]]);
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

const airTextures = new Map<string, HTMLCanvasElement>();

/**
 * Moving air: a pale block whose edges fade away. Each fade is a fraction of
 * the width or height.
 */
function softAir(
  ctx: Ctx,
  [x, y, w, h]: [number, number, number, number],
  alpha: number,
  fade: { left: number; right: number; top: number; bottom: number },
): void {
  const key = Object.values(fade).join();
  let texture = airTextures.get(key);
  if (!texture) {
    // Drawn once, small, then stretched to fit.
    const size = 64;
    texture = document.createElement('canvas');
    texture.width = texture.height = size;
    const tc = texture.getContext('2d')!;
    const image = tc.createImageData(size, size);
    const ramp = (distance: number, length: number) => {
      const u = length === 0 ? 1 : Math.min(1, distance / length);
      return u * u * (3 - 2 * u);
    };
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const u = i / (size - 1);
        const v = j / (size - 1);
        const a = ramp(u, fade.left) * ramp(1 - u, fade.right) * ramp(v, fade.top) * ramp(1 - v, fade.bottom);
        image.data.set([255, 255, 255, a * 255], (j * size + i) * 4);
      }
    }
    tc.putImageData(image, 0, 0);
    airTextures.set(key, texture);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(texture, x, y, w, h);
  ctx.restore();
}

const RISING = { left: 0.35, right: 0.35, top: 0.4, bottom: 0.08 };

/** A tall window with a storm outside, and curtains that show the wind. */
function drawWindow(ctx: Ctx, s: Storm, p: Palette, worldTime: number, time: number, dark: boolean, wake: Wake): void {
  const power = gustPower(s, worldTime);
  const warning = gustWarning(s, worldTime);
  const flash = lightning(s, worldTime);
  const x = s.x + 70;
  const w = s.w - 140;
  const top = CEILING + 34;
  const bottom = FLOOR - 26;
  const middle = x + w / 2;
  const direction = Math.sign(s.push);

  ctx.save();
  ctx.fillStyle = p.decor2;
  box(ctx, x - 14, top - 14, w + 28, bottom - top + 28, 12);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, top, w, bottom - top);
  ctx.clip();
  const sky = blend(p.decor, '#3a4a78', 0.72);
  ctx.fillStyle = blend(sky, '#ffffff', flash * 0.45);
  ctx.fillRect(x, top, w, bottom - top);
  // Clouds, then hills.
  ctx.fillStyle = blend(sky, '#1d2647', 0.3);
  for (const [cx, cy, r] of [[40, 30, 62], [130, 14, 74], [230, 34, 66], [320, 12, 70]] as const) {
    circle(ctx, x + cx + Math.sin(time * 0.3 + cx) * 10, top + cy, r);
  }
  ctx.fillStyle = blend(sky, '#1d2647', 0.42);
  circle(ctx, x + 70, bottom + 110, 190);
  circle(ctx, x + 290, bottom + 130, 190);
  if (flash > 0.15) {
    ctx.fillStyle = '#fff6c2';
    const bx = x + 90 + ((Math.floor(worldTime / s.period + s.phase) * 97) % 170);
    const bolt: Point[] = [[bx, top + 70], [bx + 34, top + 70], [bx + 14, top + 160], [bx + 38, top + 160]];
    polygon(ctx, [...bolt, [bx - 18, top + 300], [bx - 2, top + 190], [bx - 24, top + 190]]);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.4;
  const slant = direction * (10 + power * 26);
  for (let i = 0; i < 26; i++) {
    const u = (time * 1.7 + i * 0.381) % 1;
    const rx = x + ((i * 61) % w);
    const ry = top - 40 + u * (bottom - top + 40);
    line(ctx, [[rx, ry], [rx + slant, ry + 32]]);
  }
  ctx.restore();
  // Glazing bars.
  ctx.fillStyle = p.decor2;
  ctx.fillRect(middle - 5, top, 10, bottom - top);
  ctx.fillRect(x, top + (bottom - top) * 0.38, w, 9);

  // Curtains stir as a warning, then stream out with the gust.
  const cloth = blend(p.decor2, '#ffffff', dark ? 0.12 : 0.5);
  const fold = p.decor2;
  for (const edge of [x - 26, x + w - 44]) {
    const flutter = Math.sin(time * 15 + edge) * (warning * 9 + power * 13) + wake(edge + 35, 400) * 34;
    const blow = direction * power * 120 + flutter;
    const lift = power * 60;
    for (const [from, to, color] of [[0, 70, cloth], [18, 28, fold], [46, 56, fold]] as const) {
      const hem = bottom + 20 - lift;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(edge + from, top - 16);
      ctx.bezierCurveTo(edge + from, top + 180, edge + from + blow * 0.35 - flutter, hem - 160, edge + from + blow, hem);
      ctx.lineTo(edge + to + blow, hem + flutter * 0.6);
      ctx.bezierCurveTo(edge + to + blow * 0.35 - flutter, hem - 160, edge + to, top + 180, edge + to, top - 16);
      ctx.fill();
    }
  }
  ctx.fillStyle = p.decor;
  box(ctx, x - 40, top - 24, w + 80, 10, 5);
  ctx.fill();
  ctx.restore();
}

/** Wind, and sometimes rain, coming in through the window. */
function drawGust(ctx: Ctx, s: Storm, power: number, time: number, dark: boolean): void {
  if (power === 0) return;
  const direction = Math.sign(s.push);
  const height = FLOOR - CEILING;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  if (!dark) {
    softAir(ctx, [s.x, CEILING, s.w, height], 0.16 * power, { left: 0.3, right: 0.3, top: 0.12, bottom: 0.12 });
    ctx.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const u = (time * 1.5 + i * 0.381) % 1;
      const y = CEILING + 40 + ((i * 0.7549) % 1) * (height - 90) - s.up * u * 0.6;
      const x = s.x + (direction > 0 ? u : 1 - u) * (s.w - 80);
      ctx.globalAlpha = 0.85 * power * Math.sin(u * Math.PI);
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) ctx.lineTo(x + k * 10, y + Math.sin(k * 0.5 + i) * 7);
      ctx.stroke();
    }
  }
  if (s.rain) {
    ctx.strokeStyle = '#4f9be8';
    ctx.lineWidth = 4;
    for (let i = 0; i < 46; i++) {
      const u = (time * 1.9 + i * 0.381) % 1;
      const across = (i * 0.7549) % 1;
      const x = s.x + across * s.w + direction * (u - 0.5) * 120;
      const y = CEILING + 20 + u * (height - 60);
      ctx.globalAlpha = 0.9 * power * Math.sin(across * Math.PI);
      line(ctx, [[x, y], [x + direction * 15, y + 26]]);
    }
  }
  ctx.restore();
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
  softAir(ctx, [f.x, f.y, f.w, f.h], 0.15, { left: 0.3, right: 0.3, top: 0.35, bottom: 0.25 });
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
  }
  const rising = dark ? 0 : stoveHeat(s, worldTime);
  if (rising > 0) {
    ctx.fillStyle = '#ffffff';
    softAir(ctx, [s.x - STOVE_DRAFT / 2, 100, STOVE_DRAFT, s.y - 100], 0.22 * rising, RISING);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const u = (time * 0.7 + i * 0.381) % 1;
      const y = s.y - 20 - u * (s.y - 230);
      ctx.globalAlpha = 0.75 * rising * Math.sin(u * Math.PI);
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

// None close to a wall colour, so people always stand out.
const SHIRTS = ['#2a9d8f', '#ef476f', '#7b4fa3', '#3a6ea5', '#f4803c'];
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

/** A dining chair seen from the front, with its back rising behind the sitter. */
function drawChair(ctx: Ctx, s: Solid, p: Palette): void {
  const back = s.y - 128;
  ctx.fillStyle = p.solid;
  for (const x of [s.x, s.x + s.w - 10]) {
    box(ctx, x, back, 10, FLOOR - back, [5, 5, 0, 0]);
    ctx.fill();
  }
  box(ctx, s.x, back + 6, s.w, 22, 6);
  ctx.fill();
  box(ctx, s.x - 3, s.y, s.w + 6, 14, 6);
  ctx.fill();
}

type Reaction = 'gasp' | 'fist' | null;
const GASP_SECONDS = 1.3;

/** What someone does after a fright, once their hand is no longer dangerous. */
function reactionOf(person: Person, worldTime: number): Reaction {
  if (person.startledAt < 0 || personPose(person).phase === 'grab') return null;
  const t = worldTime - person.startledAt;
  if (t < GASP_SECONDS) return 'gasp';
  // Then those who tried to catch the frog shake a fist at it.
  return person.grabs && person.t >= 0 && t < GASP_SECONDS + 2 ? 'fist' : null;
}

interface Face {
  /** Direction the eyes look, in radians. */
  gaze: number;
  mouth: 'smile' | 'open' | 'gasp' | 'frown';
}

/** A head from the front, centred on x = 0. */
function drawHead(ctx: Ctx, y: number, skin: string, hair: string, bun: boolean, face: Face): void {
  ctx.fillStyle = skin;
  circle(ctx, 0, y, 33);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, y - 3, 34, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(10, y - 22, -33, y - 5);
  ctx.fill();
  if (bun) circle(ctx, 6, y - 40, 14);
  const { gaze, mouth } = face;
  for (const x of [-12, 11]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y + 2, mouth === 'gasp' ? 10 : mouth === 'open' ? 8.5 : 7);
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, x + Math.cos(gaze) * 3.5, y + 2 + Math.sin(gaze) * 3.5, 3.6);
  }
  ctx.fillStyle = blend('#7a2331', skin, 0.12);
  ctx.beginPath();
  if (mouth === 'gasp') ctx.ellipse(0, y + 21, 7, 9, 0, 0, Math.PI * 2);
  else if (mouth === 'open') ctx.ellipse(0, y + 19, 7, 6, 0, 0, Math.PI * 2);
  else if (mouth === 'frown') ctx.arc(0, y + 23, 7, Math.PI, 0);
  else ctx.arc(0, y + 14, 7, 0, Math.PI);
  ctx.fill();
}

/** Lines bursting from the head at y. t goes from 0 to 1. */
function drawSurprise(ctx: Ctx, y: number, t: number, dark: boolean): void {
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

function drawPersonBody(ctx: Ctx, person: Person, dark: boolean, plane: Plane, worldTime: number, cadence = 7): void {
  const shade = (color: string) => (dark ? blend(color, '#0a0d22', 0.84) : color);
  const look = features(person.look);
  const skin = shade(look.skin);
  const hair = shade(look.hair);
  const headY = person.y - 95;
  const reaction = reactionOf(person, worldTime);
  const phase = personPose(person).phase;
  const alert = phase === 'windup' || phase === 'grab' || reaction === 'gasp';
  const lostPhone = !person.grabs && person.startledAt >= 0;
  const walking = person.walk > 0 && person.t < 0;
  const stride = walking ? Math.sin(worldTime * cadence) * 17 : 0;
  // Sitting, the knees are at the chair's edge; standing, the legs start at the hip.
  const hip = person.standing ? person.y + 78 : SEAT + 4;
  const foot = person.standing ? FLOOR - 7 : FLOOR - 14;
  ctx.save();
  ctx.translate(person.x, walking ? -Math.abs(Math.cos(worldTime * cadence)) * 3 : 0);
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
  box(ctx, -31, person.y + 30, 62, hip + 10 - (person.y + 30), [0, 0, 14, 14]);
  ctx.fill();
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
  drawHead(ctx, headY, skin, hair, look.style === 1, {
    gaze: watching ? Math.atan2(plane.y - headY, plane.x - person.x) : lostPhone ? 1.9 : 2.3,
    mouth: reaction === 'gasp' ? 'gasp' : alert ? 'open' : reaction === 'fist' || lostPhone ? 'frown' : 'smile',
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

function drawPersonArm(ctx: Ctx, person: Person, p: Palette, dark: boolean, worldTime: number): void {
  const pose = personPose(person);
  let { handX, handY, open } = pose;
  const look = features(person.look);
  const sleeve = dark ? blend(look.shirt, '#0a0d22', 0.84) : look.shirt;
  const skin = dark ? blend(look.skin, '#0a0d22', 0.55) : look.skin;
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
  }
  drawArm(ctx, [person.x + 27, shoulderY], [idleX, idleY], 14, 0, p.solid, sleeve, skin);
  // The other one straightens as it reaches.
  const bend = pose.phase === 'grab' ? 0 : -14;
  drawArm(ctx, [person.x - 27, shoulderY], [handX, handY], bend, open, p.solid, sleeve, skin);
  if (!person.grabs) {
    // Absorbed in a phone.
    const dropped = person.startledAt >= 0;
    // Once dropped, it tumbles to the floor and stays there.
    const landing = FLOOR - 9 - (pose.handY - 18);
    const fall = dropped ? Math.min(landing, 620 * since * since) : 0;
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

function drawAthlete(ctx: Ctx, a: Athlete, p: Palette, dark: boolean, plane: Plane, worldTime: number): void {
  const shade = (color: string) => (dark ? blend(color, '#0a0d22', 0.84) : color);
  const look = features(a.look);
  const skin = dark ? blend(look.skin, '#0a0d22', 0.55) : look.skin;
  const face = shade(look.skin);
  const hair = shade(look.hair);
  const shirt = shade(look.shirt);
  const shorts = shade(TROUSERS[a.look % 4]!);
  const shoe = shade('#1f2233');
  const { u, y } = athletePose(a, worldTime);
  const fright = (worldTime - a.startledAt) / GASP_SECONDS;
  const startled = fright >= 0 && fright < 1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (a.kind === 'runner') {
    // The treadmill, then a runner who gets nowhere.
    ctx.fillStyle = p.solid;
    box(ctx, a.x - 118, FLOOR - 26, 236, 22, 10);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 13;
    line(ctx, [[a.x + 96, FLOOR - 20], [a.x + 88, FLOOR - 146]]);
    ctx.fillStyle = p.accent;
    box(ctx, a.x + 66, FLOOR - 166, 46, 26, 7);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    for (let i = 0; i < 7; i++) {
      const along = (((i * 32 - worldTime * 260) % 224) + 224) % 224;
      ctx.fillRect(a.x - 112 + along, FLOOR - 18, 10, 6);
    }
    const lift = FLOOR - 167 - a.y;
    ctx.translate(0, -lift);
    const person: Person = {
      x: a.x, y: a.y + lift, home: a.x, standing: true, grabs: true, walk: 1, phase: 0, look: a.look,
      t: -1, startledAt: startled ? a.startledAt : -1, targetX: 0, targetY: 0,
    };
    drawPersonBody(ctx, person, dark, plane, worldTime, 12);
    const pump = Math.sin(worldTime * 12) * 22;
    for (const side of [-1, 1]) {
      const hand: Point = [a.x + side * 34 + 6, person.y - 6 + side * pump];
      drawArm(ctx, [a.x + side * 27, person.y - 47], hand, side * 16, 0, p.solid, shirt, skin);
    }
  } else if (a.kind === 'chinups') {
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 11;
    line(ctx, [[a.x - 60, CEILING], [a.x - 60, a.y], [a.x + 60, a.y], [a.x + 60, CEILING]]);
    // Legs tucked back, with the soles showing.
    for (const side of [-1, 1]) {
      const kick = Math.sin(worldTime * 5 + side) * 3;
      ctx.strokeStyle = face;
      ctx.lineWidth = 18;
      line(ctx, [[a.x + side * 14, y + 88], [a.x + side * 14 + kick, y + TUCKED - 20]]);
      ctx.strokeStyle = shorts;
      ctx.lineWidth = 25;
      line(ctx, [[a.x + side * 13, y + 62], [a.x + side * 14, y + 92]]);
      ctx.fillStyle = shoe;
      box(ctx, a.x + side * 14 - 13 + kick, y + TUCKED - 24, 26, 24, 9);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(a.x, y);
    ctx.fillStyle = shorts;
    box(ctx, -31, 38, 62, 36, [0, 0, 12, 12]);
    ctx.fill();
    ctx.fillStyle = hair;
    if (look.style === 0) {
      box(ctx, -38, -121, 76, 74, [34, 34, 14, 14]);
      ctx.fill();
    }
    ctx.fillStyle = shirt;
    box(ctx, -33, -62, 66, 112, [26, 26, 8, 8]);
    ctx.fill();
    ctx.fillStyle = face;
    box(ctx, -10, -74, 20, 20, 6);
    ctx.fill();
    drawHead(ctx, -95, face, hair, false, {
      gaze: Math.atan2(plane.y - (y - 95), plane.x - a.x),
      mouth: startled ? 'gasp' : u > 0.8 ? 'smile' : 'frown',
    });
    if (startled) drawSurprise(ctx, -95, fright, dark);
    ctx.restore();
    for (const side of [-1, 1]) {
      drawArm(ctx, [a.x + side * 27, y - 47], [a.x + side * 46, a.y], side * (6 + u * 26), 0, p.solid, shirt, skin);
    }
  } else {
    // A pale rack stands behind; the bench and everything on it is solid.
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 12;
    line(ctx, [[a.x + 34, FLOOR - 6], [a.x + 34, a.y - 96], [a.x + 20, a.y - 104]]);
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 12;
    line(ctx, [[a.x - 62, a.y + 14], [a.x - 62, FLOOR - 6]]);
    line(ctx, [[a.x + 72, a.y + 14], [a.x + 72, FLOOR - 6]]);
    ctx.fillStyle = p.solid;
    box(ctx, a.x - 92, a.y, 194, 18, 8);
    ctx.fill();
    // Lying back, knees bent, feet on the floor.
    ctx.strokeStyle = face;
    ctx.lineWidth = 19;
    line(ctx, [[a.x - 124, a.y - 14], [a.x - 120, FLOOR - 18]]);
    ctx.fillStyle = shoe;
    box(ctx, a.x - 142, FLOOR - 16, 36, 15, [9, 6, 3, 3]);
    ctx.fill();
    ctx.strokeStyle = shorts;
    ctx.lineWidth = 27;
    line(ctx, [[a.x - 74, a.y - 16], [a.x - 122, a.y - 18]]);
    ctx.fillStyle = shirt;
    box(ctx, a.x - 82, a.y - 38, 128, 38, [12, 20, 12, 12]);
    ctx.fill();
    ctx.save();
    ctx.translate(a.x + 72, a.y - 27);
    ctx.rotate(Math.PI / 2);
    ctx.scale(0.86, 0.86);
    const push = Math.cos((worldTime / a.period + a.phase) * Math.PI * 2 - Math.PI / 2) > 0;
    drawHead(ctx, 0, face, hair, look.style === 1, { gaze: Math.PI, mouth: startled ? 'gasp' : push ? 'frown' : 'smile' });
    if (startled) drawSurprise(ctx, 0, fright, dark);
    ctx.restore();
    // The bar is end-on, so its plates are what you see.
    drawArm(ctx, [a.x + 22, a.y - 20], [a.x, y], 16 * (1 - u), 0, p.solid, shirt, skin);
    for (const [r, color] of [[PLATE_RADIUS, p.solid], [PLATE_RADIUS - 8, p.accent], [18, p.solid], [7, p.decor2]] as const) {
      ctx.fillStyle = color;
      circle(ctx, a.x, y, r);
    }
  }
  ctx.restore();
}

/** Bend pushes the elbow sideways. Fingers appear as the hand opens. */
function drawArm(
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
  softAir(ctx, [v.x, CEILING, v.w, FLOOR - CEILING], 0.2, RISING);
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
  const sideways = f.push > 0 ? { left: 0.2, right: 0.6 } : { left: 0.6, right: 0.2 };
  const fade = f.up < 0 ? { left: 0.35, right: 0.35, top: 0.1, bottom: 0.55 } : { ...sideways, top: 0.45, bottom: 0.45 };
  softAir(ctx, [f.x, f.y, f.w, f.h], 0.2 * power, fade);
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
  if (!dark) softAir(ctx, [x - VACUUM_DRAFT / 2, top - 30, VACUUM_DRAFT, FLOOR - top + 30], 0.2, RISING);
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

/** Dust knocked out of the furniture by a landing. */
function drawDust(ctx: Ctx, b: Bed, worldTime: number): void {
  const u = (worldTime - b.hitAt) / 0.75;
  if (u >= 1 || b.kind === 'ball') return;
  const top = Math.min(FLOOR, bedTop(b, b.hitX));
  const out = 1 - (1 - u) ** 3;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.75 * (1 - u);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.04 + (i / 8) * 0.92);
    const reach = out * (46 + ((i * 37) % 40));
    circle(ctx, b.hitX + Math.cos(a) * reach * 1.5, top + Math.sin(a) * reach * 0.8, (7 + ((i * 5) % 8)) * (0.5 + out * 0.7));
  }
  ctx.restore();
}

function drawBed(ctx: Ctx, b: Bed, p: Palette, worldTime: number, dark: boolean): void {
  drawDust(ctx, b, worldTime);
  const since = worldTime - b.hitAt;
  const squash = since < 0.6 ? Math.sin(since * 22) * 14 * (1 - since / 0.6) : 0;
  const y = b.y + squash;
  const middle = b.x + b.w / 2;
  if (b.kind === 'ball') {
    const r = b.w / 2;
    ctx.save();
    ctx.translate(middle, FLOOR);
    ctx.scale(1 + squash / 260, 1 - squash / 130);
    ctx.fillStyle = p.accent;
    circle(ctx, 0, -r, r);
    // Ribs around it, and a shine.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.45;
    for (const rx of [0.94, 0.68, 0.3]) {
      ctx.beginPath();
      ctx.ellipse(0, -r, r * rx, r - 2, Math.PI / 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = dark ? 0.15 : 0.7;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 1.5, 17, 9, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (b.kind === 'beanbag' || b.kind === 'pouf') {
    ctx.save();
    ctx.translate(0, FLOOR);
    ctx.scale(1, (FLOOR - y) / (FLOOR - b.y));
    ctx.translate(0, -FLOOR);
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(b.x + 16, FLOOR);
    ctx.quadraticCurveTo(b.x, FLOOR, b.x + 0.5, bedTop(b, b.x + 0.5));
    for (let i = 1; i < 40; i++) {
      // Closer together near the edges, where it's steepest.
      const x = middle - (b.w / 2) * Math.cos((i / 40) * Math.PI);
      ctx.lineTo(x, bedTop(b, x));
    }
    ctx.lineTo(b.x + b.w - 0.5, bedTop(b, b.x + b.w - 0.5));
    ctx.quadraticCurveTo(b.x + b.w, FLOOR, b.x + b.w - 16, FLOOR);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.fillStyle = p.solid;
    ctx.lineCap = 'round';
    if (b.kind === 'beanbag') {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(middle - 10, b.y + 6);
      ctx.quadraticCurveTo(middle + 28, b.y + 26, middle + 22, FLOOR - 14);
      ctx.stroke();
    } else {
      // Polka dots, like the quilts, with a dimple where it's buttoned.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = p.decor2;
      for (let row = 0; row < 3; row++) {
        for (let k = -4; k <= 4; k++) circle(ctx, middle + (k + (row % 2) / 2) * 34, b.y + 16 + row * 25, 6);
      }
      ctx.restore();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(middle - 24, b.y + 2);
      ctx.quadraticCurveTo(middle, b.y + 14, middle + 24, b.y + 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  ctx.fillStyle = p.solid;
  ctx.fillRect(b.x + 14, FLOOR - 16, 14, 16);
  ctx.fillRect(b.x + b.w - 28, FLOOR - 16, 14, 16);
  if (b.kind === 'bed') {
    box(ctx, b.x, FLOOR - 40, b.w, 28, 8);
    ctx.fill();
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    box(ctx, b.x + 4, y, b.w - 8, FLOOR - 36 - y, 16);
    ctx.fill();
    // Quilt, leaving the pillow end white.
    ctx.fillStyle = p.accent;
    box(ctx, b.x + 4, y, b.w - 90, FLOOR - 28 - y, [16, 4, 4, 4]);
    ctx.fill();
    ctx.fillStyle = p.bright;
    for (let x = b.x + 34; x < b.x + b.w - 110; x += 44) circle(ctx, x, y + 26, 7);
  } else {
    // Matches bedTop.
    const round = b.kind === 'armchair' ? 36 : 28;
    box(ctx, b.x, y, b.w, FLOOR - 12 - y, [round, round, 14, 14]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    const seats = b.kind === 'armchair' ? 1 : 3;
    const cushion = (b.w - 32 - (seats - 1) * 4) / seats;
    for (let i = 0; i < seats; i++) {
      const left = i === 0 ? 24 : 12;
      const right = i === seats - 1 ? 24 : 12;
      box(ctx, b.x + 16 + i * (cushion + 4), y + 7, cushion, 58, [left, right, 12, 12]);
      ctx.fill();
    }
  }
}

function drawSwing(ctx: Ctx, s: Swing, p: Palette, worldTime: number, dark: boolean): void {
  const pose = swingPose(s, worldTime);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[s.x, CEILING], [pose.x, pose.y]]);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(-pose.angle);
  if (s.kind === 'bag') {
    const { half, radius } = BAG;
    // Straps, the bag, then bands of tape.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    line(ctx, [[-radius + 8, -half + 6], [0, -half - 26], [radius - 8, -half + 6]]);
    ctx.fillStyle = p.accent;
    box(ctx, -radius, -half, radius * 2, half * 2, [14, 14, 20, 20]);
    ctx.fill();
    ctx.fillStyle = p.solid;
    ctx.fillRect(-radius, -half + 20, radius * 2, 9);
    ctx.fillRect(-radius, half - 36, radius * 2, 9);
    ctx.restore();
    return;
  }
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

function drawBird(ctx: Ctx, b: Bird, p: Palette, worldTime: number, time: number): void {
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
  ctx.fillStyle = '#1b1b2f';
  circle(ctx, -19, -12, 2.2);
  ctx.restore();
}

function drawPlant(ctx: Ctx, plant: Plant, p: Palette, dark: boolean, time: number, wake: Wake): void {
  // Soft greens and a pale pot: background, like everything you can fly through.
  const mix = dark ? 0.12 : 0.66;
  const leaf = blend(p.decor, '#4dba78', mix);
  const leafDark = blend(p.decor, '#36995f', mix + 0.04);
  const pot = p.decor2;
  const rim = p.decor;
  const hanging = plant.kind === 'hanging';
  const sway = wake(plant.x, hanging ? 230 : 520) + Math.sin(time * 1.1 + plant.x) * 0.05;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.translate(plant.x, hanging ? CEILING : FLOOR);
  ctx.scale(plant.size, plant.size);
  const blade = (x: number, y: number, angle: number, length: number, width: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-width, -length * 0.55, 0, -length);
    ctx.quadraticCurveTo(width, -length * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  };

  if (hanging) {
    ctx.rotate(-sway * 0.3);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    line(ctx, [[-30, 118], [0, 0], [30, 118]]);
    // Trailing vines with paired leaves.
    for (const [x, length] of [[-28, 120], [-12, 165], [8, 135], [26, 175]] as const) {
      ctx.strokeStyle = leafDark;
      const swing = -sway * 34;
      ctx.beginPath();
      ctx.moveTo(x, 135);
      ctx.quadraticCurveTo(x * 1.5, 135 + length * 0.5, x * 1.5 + swing, 135 + length);
      ctx.stroke();
      for (let d = 0.25; d <= 1; d += 0.25) {
        const lx = x * (1 + 0.5 * d) + swing * d * d;
        blade(lx, 135 + length * d, 2.2, 24, 11, leaf);
        blade(lx, 135 + length * d, -2.2, 24, 11, leafDark);
      }
    }
    ctx.fillStyle = pot;
    box(ctx, -38, 112, 76, 48, [8, 8, 26, 26]);
    ctx.fill();
    ctx.fillStyle = rim;
    box(ctx, -42, 108, 84, 12, 6);
    ctx.fill();
    ctx.restore();
    return;
  }

  const top = -62;
  if (plant.kind === 'snake') {
    for (const [x, a, length] of [[-16, -0.24, 118], [16, 0.22, 128], [-6, -0.08, 160], [8, 0.1, 146]] as const) {
      blade(x, top + 6, a + sway * 0.22, length, 17, leafDark);
      blade(x, top + 6, a + sway * 0.22, length * 0.9, 8, leaf);
    }
  } else if (plant.kind === 'fern') {
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.34;
      blade(0, top + 6, a + sway * (0.3 + Math.abs(a) * 0.15), 118 - Math.abs(i - 4) * 7, 15, i % 2 ? leaf : leafDark);
    }
  } else {
    // A rubber plant: one stem with big round leaves.
    const bend = (h: number) => sway * 42 * (h / 190) ** 2;
    ctx.strokeStyle = leafDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.quadraticCurveTo(0, top - 100, bend(190), top - 190);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const h = 40 + i * 29;
      const side = i % 2 ? 1 : -1;
      blade(bend(h), top - h, side * (1.05 - i * 0.07) + sway * 0.3, 74 - i * 3, 27, i % 2 ? leaf : leafDark);
    }
    blade(bend(190), top - 185, sway * 0.4, 58, 20, leaf);
  }
  ctx.fillStyle = pot;
  polygon(ctx, [[-36, top + 8], [36, top + 8], [27, 0], [-27, 0]]);
  ctx.fillStyle = rim;
  box(ctx, -41, top, 82, 15, 6);
  ctx.fill();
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

function drawSolid(ctx: Ctx, s: Solid, p: Palette, time: number, dark: boolean, wake: Wake): void {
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
    case 'crate':
      box(ctx, s.x + 1, s.y + 1, s.w - 2, s.h - 2, 6);
      ctx.fill();
      ctx.fillStyle = p.accent;
      for (let i = 0; i < 3; i++) ctx.fillRect(s.x + 9, s.y + 10 + i * 19, s.w - 18, 14);
      break;
    case 'rack': {
      // A frame with rows of dumbbells.
      ctx.fillRect(s.x, s.y, 12, s.h);
      ctx.fillRect(s.x + s.w - 12, s.y, 12, s.h);
      const colors = [p.accent, p.bright];
      for (let y = s.y + 54, row = 0; y < FLOOR; y += 62, row++) {
        ctx.fillStyle = p.solid;
        box(ctx, s.x, y - 4, s.w, 14, 4);
        ctx.fill();
        const count = Math.floor((s.w - 30) / 66);
        const pitch = (s.w - 24) / count;
        for (let i = 0; i < count; i++) {
          const x = s.x + 12 + pitch * (i + 0.5);
          ctx.fillStyle = p.solid;
          ctx.fillRect(x - 14, y - 26, 28, 8);
          ctx.fillStyle = colors[(i + row) % 2]!;
          for (const end of [-26, 10]) {
            box(ctx, x + end, y - 41, 16, 37, 5);
            ctx.fill();
          }
        }
      }
      break;
    }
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
          // Books rock on their shelf, each a little differently.
          ctx.save();
          ctx.translate(x + 6.5, y + 58);
          ctx.rotate(wake(s.x + i * 9, s.y - 40) * (0.12 + ((i * 3 + row) % 4) * 0.06));
          ctx.fillRect(-6.5, -h, 13, h);
          ctx.restore();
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
  const caught = scene.popups.filter((p) => p.kind !== null).at(-1);
  if (!caught?.kind) return;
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
  /** Heavy eyelids and a frown, after a crash. */
  sad?: boolean;
  blissful: boolean;
  /** 1 just after eating, fading to 0. */
  full: number;
  open: boolean;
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
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, x + 1.6, y - lean + (mood.sad ? 2 : 0), mood.scared ? 2 : 3);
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
    ctx.ellipse(headX + 6, headY + 3, 4, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood.sad) {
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

/** The nearest bug a sitting cat can't resist, as an offset from its feet. */
function bugNear(bugs: Bug[], cat: Cat, worldTime: number): { x: number; y: number } | null {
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

function drawCat(
  ctx: Ctx,
  cat: Cat,
  p: Palette,
  worldTime: number,
  time: number,
  bug: { x: number; y: number } | null,
): void {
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
    if (bug) {
      // Two quick swats, then a pause to think about it.
      const beat = (time * 0.9 + cat.x) % 1;
      const swat = beat < 0.6 ? Math.sin((beat / 0.6) * Math.PI * 2) ** 2 : 0;
      const side = bug.x < 0 ? -1 : 1;
      // Out to the side, so the paw isn't lost behind its head.
      const up = bug.y + 34;
      const angle = Math.atan2(up, side * Math.max(Math.abs(bug.x), Math.abs(up) * 0.7));
      const reach = 14 + swat * 48;
      ctx.lineWidth = 12;
      line(ctx, [[side * 14, -32], [side * 14 + Math.cos(angle) * reach, -32 + Math.sin(angle) * reach]]);
      headX += side * 5;
    }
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
  // Wide eyes when it's hunting, and they follow the bug.
  const keen = !alert && bug !== null;
  const glance = keen ? Math.sign(bug.x) * 2 : 0;
  ctx.fillStyle = p.bright;
  for (const x of [-10 + glance, 5 + glance]) {
    ctx.beginPath();
    ctx.ellipse(x, keen ? -3 : -1, 4.5, alert || keen ? 6.5 : 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlane(ctx: Ctx, scene: Scene, bob: number): void {
  const { time } = scene;
  const { plane } = scene.run;
  const sinceCatch = time - (scene.popups.filter((p) => p.kind !== null).at(-1)?.t ?? -9);
  ctx.save();
  ctx.translate(plane.x, plane.y + bob);
  ctx.rotate(-plane.angle + (plane.stalled ? Math.sin(time * 40) * 0.07 : 0));
  drawFrog(ctx, {
    lean: Math.max(-1, Math.min(1, plane.angle * 1.8)),
    scared: plane.stalled,
    // Frogs love the rain, whatever it does to the plane.
    blissful: plane.wet > 0.25,
    full: sinceCatch > TONGUE_SECONDS ? Math.max(0, 1 - (sinceCatch - TONGUE_SECONDS) / 0.5) : 0,
    open: sinceCatch < TONGUE_SECONDS,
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

/** After a crash: the frog still sits in the plane, but neither looks its best. */
function drawCrumple(ctx: Ctx, pose: { x: number; y: number; angle: number }, time: number): void {
  const falling = pose.y < FLOOR - 20;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  drawFrog(ctx, { lean: falling ? 0 : 0.35, scared: falling, sad: !falling, blissful: false, full: 0, open: false, time });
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
