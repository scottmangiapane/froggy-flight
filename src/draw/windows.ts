import { scatter } from '../maths.ts';
import type { Mirror } from '../world/furniture.ts';
import { CEILING, FLOOR } from '../world/space.ts';
import { gustPower, gustWarning, lightningSeen, type Storm, WINDOW_INSET } from '../world/weather.ts';
import { drawCrumple, drawPlane } from './frog.ts';
import { drawBolt, drawView, FLASH } from './outside.ts';
import { blend, type Palette } from './palettes.ts';
import type { Scene, Wake } from './scene.ts';
import { box, circle, type Ctx, line, polygon } from './shapes.ts';
import { DARK_AIR, softAir } from './soft.ts';

/** Storm windows, and mirrors. */

export const RISING = { left: 0.35, right: 0.35, top: 0.4, bottom: 0.08 };

/** A tall window with a storm outside, and curtains that show the wind. */
export function drawWindow(ctx: Ctx, s: Storm, p: Palette, worldTime: number, time: number, dark: boolean, wake: Wake, left: number, right: number): void {
  const power = gustPower(s, worldTime);
  const warning = gustWarning(s, worldTime);
  const x = s.x + WINDOW_INSET;
  const w = s.w - WINDOW_INSET * 2;
  const top = CEILING + 34;
  const bottom = FLOOR - 26;
  const direction = Math.sign(s.push);
  const flash = lightningSeen(s, worldTime, left, right);

  ctx.save();
  if (flash > 0) {
    // Its light spills onto the wall, strongest by the glass.
    const reach = w / 2 + 330;
    ctx.save();
    ctx.translate(x + w / 2, (top + bottom) / 2);
    ctx.scale(1, 0.8);
    const spill = ctx.createRadialGradient(0, 0, w * 0.3, 0, 0, reach);
    spill.addColorStop(0, FLASH);
    spill.addColorStop(1, `${FLASH}00`);
    ctx.fillStyle = spill;
    ctx.globalAlpha = flash * (dark ? 0.42 : 0.5);
    ctx.beginPath();
    ctx.rect(-reach, (CEILING - (top + bottom) / 2) / 0.8, reach * 2, (FLOOR - CEILING) / 0.8);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = p.decor2;
  box(ctx, x - 14, top - 14, w + 28, bottom - top + 28, 12);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, top, w, bottom - top);
  ctx.clip();
  const sky = blend(p.decor, '#3a4a78', 0.72);
  ctx.fillStyle = blend(sky, FLASH, flash * 0.45);
  ctx.fillRect(x, top, w, bottom - top);
  // Clouds, then the street.
  ctx.fillStyle = blend(sky, '#1d2647', 0.3);
  for (let cx = 40, i = 0; cx < w + 40; cx += 93, i++) circle(ctx, x + cx + Math.sin(time * 0.3 + cx) * 10, top + (i % 2 ? 13 : 32), i % 2 ? 72 : 64);
  drawBolt(ctx, x + 40 + ((Math.floor(worldTime / s.period + s.phase) * 97) % (w - 100)), top + 60, flash);
  drawView(ctx, x, x + w, bottom, left, sky, flash, direction * power * 14 + Math.sin(time * 9) * (2 + power * 5));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  ctx.globalAlpha = 0.4;
  // It falls the way it slants, and wraps round so that every window is filled from edge to edge.
  const fall = bottom - top + 40;
  for (let i = 0; i < w / 13; i++) {
    const u = (time * 1.7 + i * 0.381) % 1;
    const rx = x - 12 + ((scatter(i) * (w + 12) + u * fall * RAIN_SLANT) % (w + 12));
    const ry = top - 40 + u * fall;
    line(ctx, [[rx, ry], [rx + direction * 32 * RAIN_SLANT, ry + 32]]);
  }
  ctx.restore();
  // Glazing bars.
  ctx.fillStyle = p.decor2;
  const panes = Math.max(1, Math.round(w / 170));
  for (let i = 1; i < panes; i++) ctx.fillRect(x + (w * i) / panes - 5, top, 10, bottom - top);
  ctx.fillRect(x, top + (bottom - top) * 0.38, w, 9);

  if (s.rain && power > 0) {
    // Each drop comes in somewhere within the window frame, then blows on a little way, behind the curtains.
    ctx.strokeStyle = '#4f9be8';
    ctx.lineWidth = 4;
    ctx.lineCap = 'butt';
    const drops = Math.round(12 + s.w / 14);
    for (let i = 0; i < drops; i++) {
      const u = (time * 2.6 + i * 0.381) % 1;
      const rx = x + scatter(i) * w + direction * u * 170 * RAIN_SLANT;
      const ry = CEILING + 40 + scatter(i * 7) * (FLOOR - CEILING - 250) + u * 170;
      ctx.globalAlpha = 0.9 * power * Math.sin(u * Math.PI);
      line(ctx, [[rx, ry], [rx + direction * 26 * RAIN_SLANT, ry + 26]]);
    }
    ctx.globalAlpha = 1;
  }

  // Curtains stir as a warning, then stream out with the gust.
  const cloth = blend(blend(p.decor2, '#ffffff', dark ? 0.12 : 0.5), FLASH, flash * 0.4);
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

/** How far rain blows sideways as it falls, as in the garden. */
const RAIN_SLANT = 0.36;

/** Wind coming in through the window. */
export function drawGust(ctx: Ctx, s: Storm, power: number, time: number, dark: boolean): void {
  if (power === 0) return;
  const direction = Math.sign(s.push);
  const height = FLOOR - CEILING;
  const from = s.x + WINDOW_INSET;
  const reach = s.w - WINDOW_INSET;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  if (!dark) softAir(ctx, [from, CEILING, reach, height], 0.16 * power, { left: 0.3, right: 0.3, top: 0.12, bottom: 0.12 });
  ctx.lineWidth = 5;
  for (let i = 0; i < 12; i++) {
    const u = (time * 1.5 + i * 0.381) % 1;
    const y = CEILING + 40 + ((i * 0.7549) % 1) * (height - 90) - s.up * u * 0.6;
    const x = from + (direction > 0 ? u : 1 - u) * (reach - 80);
    ctx.globalAlpha = 0.85 * power * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) ctx.lineTo(x + k * 10, y + Math.sin(k * 0.5 + i) * 7);
    ctx.stroke();
  }
  ctx.restore();
}

/** The frog in a mirror, which must be clipped to its glass. However high the plane is, it can be seen in there. */
export function drawReflection(ctx: Ctx, scene: Scene, x: number, y: number, w: number, h: number): void {
  if (scene.intro !== null) return;
  const crumpled = scene.crashTime !== null;
  const from = crumpled ? scene.crashPose : scene.run.plane;
  if (from.x < x - 110 || from.x > x + w + 60) return;
  const up = (FLOOR - from.y) / (FLOOR - CEILING);
  ctx.save();
  // Smaller, and set back from the real one so both can be seen.
  ctx.globalAlpha = 0.6;
  ctx.translate(from.x + 34, y + h - 24 - up * (h - 62));
  ctx.scale(0.85, 0.85);
  ctx.translate(-from.x, -from.y);
  if (crumpled) drawCrumple(ctx, scene.crashPose, scene.time);
  else drawPlane(ctx, scene, 0);
  ctx.restore();
}

/** A pale full-length mirror, with the frog going by in it. */
export function drawMirror(ctx: Ctx, m: Mirror, p: Palette, scene: Scene): void {
  ctx.fillStyle = p.decor;
  box(ctx, m.x - 9, m.y - 9, m.w + 18, m.h + 18, m.w / 2 + 9);
  ctx.fill();
  ctx.save();
  box(ctx, m.x, m.y, m.w, m.h, m.w / 2);
  ctx.fillStyle = p.decor2;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = p.wall;
  polygon(ctx, [[m.x + 10, m.y + m.h], [m.x + m.w * 0.55, m.y], [m.x + m.w * 0.72, m.y], [m.x + 40, m.y + m.h]]);
  drawReflection(ctx, scene, m.x, m.y, m.w, m.h);
  ctx.restore();
}
