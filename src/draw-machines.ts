import { DOG, drawPupHead, drawSock, furIn } from './draw-pets.ts';
import { RISING } from './draw-windows.ts';
import type { Palette } from './palettes.ts';
import { box, circle, type Ctx, drawGlow, polygon } from './shapes.ts';
import { DARK_AIR, softAir } from './soft.ts';
import {
  CEILING, type Fan, flameHeight, FLOOR, type PullCord, pupY, sizzle, sockPup, type Stove, STOVE_DRAFT, stoveHeat, type Toaster,
  toasterHeat, toastPoses, type Vacuum, VACUUM_DRAFT, VACUUM_HEIGHT, VACUUM_WIDTH, vacuumX, type Vent,
} from './world.ts';

/** Vents, fans, vacuums, toasters, stoves and light cords. */

/** Flat rings of light, for things that glow in the dark. */
/** Puffs drifting up and away from a kettle. */
export function drawSteam(ctx: Ctx, f: Fan, time: number, dark: boolean): void {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  if (!dark) softAir(ctx, [f.x, f.y, f.w, f.h], 0.15, { left: 0.3, right: 0.3, top: 0.35, bottom: 0.25 });
  for (let i = 0; i < 9; i++) {
    const u = (time * 0.45 + i * 0.381) % 1;
    const drift = 0.1 + u * (0.25 + (i % 3) * 0.28);
    ctx.globalAlpha = 0.6 * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
    circle(ctx, f.x + drift * f.w, f.y + (1 - u) * f.h, 8 + u * 22);
  }
  ctx.restore();
}

export function drawToast(ctx: Ctx, t: Toaster, worldTime: number, dark: boolean): void {
  for (const pose of toastPoses(t, worldTime)) {
    if (t.kind === 'paper') {
      if (dark) drawGlow(ctx, pose.x, pose.y, 40, '#ffffff');
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.angle);
      ctx.fillStyle = '#26324a';
      box(ctx, -18, -23, 36, 46, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      box(ctx, -15.5, -20.5, 31, 41, 2);
      ctx.fill();
      ctx.fillStyle = '#9aa7bf';
      for (const y of [-12, -4, 4, 12]) ctx.fillRect(-9, y, y === 12 ? 11 : 18, 3);
      ctx.restore();
      continue;
    }
    if (t.kind === 'sock') {
      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.angle);
      drawSock(ctx, dark ? '#8e98d8' : pose.x < t.x ? '#ef476f' : '#ffc300');
      ctx.restore();
      continue;
    }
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

/** A light that blinks faster as paper is about to shoot out. */
function drawPrinterLight(ctx: Ctx, t: Toaster, worldTime: number): void {
  const heat = toasterHeat(t, worldTime);
  const on = heat > 0 && Math.sin(heat * heat * 40) > 0;
  ctx.fillStyle = on ? '#ff4d4d' : '#5ad17a';
  circle(ctx, t.x + 44, t.y + 16, 5);
  if (on) drawGlow(ctx, t.x + 44, t.y + 16, 34, '#ff4d4d');
  if (heat > 0) {
    // The next sheet creeps out.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(t.x - 16, t.y - 16 * heat, 32, 16 * heat);
  }
}

/** Who's been digging the socks out. It goes behind the basket, with its paws and its own sock in front. */
export function drawSockPup(ctx: Ctx, t: Toaster, p: Palette, worldTime: number, dark: boolean): void {
  const pup = sockPup(t, worldTime);
  if (pup === 0) return;
  const sock = toastPoses(t, worldTime)[0];
  ctx.save();
  ctx.translate(t.x, pupY(t, pup));
  // Its ears fly up as it drops back down.
  const flap = Math.min(1, 0.12 + Math.abs(Math.sin(worldTime * 9)) * 0.16 + (1 - pup) * 0.9);
  drawPupHead(ctx, p, dark, sock ? [(sock.x - t.x) / 40, (sock.y - t.y + 90) / 90] : [0, 0], flap);
  ctx.restore();
}

export function drawSockPupPaws(ctx: Ctx, t: Toaster, p: Palette, worldTime: number, dark: boolean): void {
  const pup = sockPup(t, worldTime);
  if (pup < 0.5) return;
  // One it's keeping, swinging from its mouth.
  ctx.save();
  ctx.translate(t.x, pupY(t, pup) + 17);
  ctx.rotate(Math.sin(worldTime * 8) * 0.16);
  ctx.scale(0.78, 0.78);
  ctx.translate(5, 16);
  drawSock(ctx, dark ? '#8e98d8' : '#3a86ff');
  ctx.restore();
  for (const side of [-1, 1]) {
    ctx.fillStyle = p.solid;
    box(ctx, t.x + side * 40 - 12, t.y - 9, 24, 22, 10);
    ctx.fill();
    ctx.fillStyle = furIn(DOG.cream, dark);
    box(ctx, t.x + side * 40 - 8.5, t.y - 5.5, 17, 15, 7);
    ctx.fill();
  }
}

/** The slots glow as the toast is about to pop. */
export function drawToasterGlow(ctx: Ctx, t: Toaster, worldTime: number): void {
  if (t.kind === 'paper') return drawPrinterLight(ctx, t, worldTime);
  const heat = toasterHeat(t, worldTime);
  if (heat === 0) return;
  if (t.kind === 'sock') {
    // The washing wriggles first.
    ctx.fillStyle = '#ef476f';
    ctx.strokeStyle = '#26324a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    const lump = t.x + Math.sin(worldTime * 34) * 7 * heat;
    ctx.moveTo(lump - 24, t.y + 1);
    ctx.ellipse(lump, t.y + 2 - heat * 10, 24, 16, 0, Math.PI, 0);
    ctx.lineTo(lump + 24, t.y + 1);
    ctx.stroke();
    ctx.fill();
    return;
  }
  const rattle = Math.sin(worldTime * 70) * 2 * heat;
  ctx.save();
  ctx.fillStyle = '#ff6b35';
  ctx.globalAlpha = heat;
  box(ctx, t.x - 29 + rattle, t.y - 4, 58, 8, 4);
  ctx.fill();
  ctx.restore();
  drawGlow(ctx, t.x, t.y, 30 + heat * 40, '#ff6b35');
}

export function drawStove(ctx: Ctx, s: Stove, p: Palette, worldTime: number, time: number, dark: boolean): void {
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
  const rising = stoveHeat(s, worldTime);
  if (rising > 0) {
    ctx.fillStyle = '#ffffff';
    if (!dark) softAir(ctx, [s.x - STOVE_DRAFT / 2, CEILING + 70, STOVE_DRAFT, s.y - CEILING - 70], 0.22 * rising, RISING);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const u = (time * 0.7 + i * 0.381) % 1;
      const y = s.y - 20 - u * (s.y - 310);
      ctx.globalAlpha = 0.75 * rising * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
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

export function drawPullCord(ctx: Ctx, c: PullCord, p: Palette, worldTime: number, time: number, dark: boolean): void {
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

export function drawVent(ctx: Ctx, v: Vent, p: Palette, time: number, dark: boolean): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  const count = Math.round(v.w / 34);
  const travel = FLOOR - CEILING - 40;
  for (let i = 0; i < count; i++) {
    const x = v.x + ((i + 0.5) * v.w) / count;
    const u = (time * 0.55 + i * 0.381) % 1;
    // Rushes out of the grille, then slows as it rises.
    const y = FLOOR - 10 - u * (1.4 - 0.4 * u) * travel;
    ctx.globalAlpha = 0.75 * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
    ctx.lineWidth = dark ? 4 : 5;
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
  if (!dark) softAir(ctx, [v.x, CEILING, v.w, FLOOR - CEILING], 0.2, RISING);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.solid;
  box(ctx, v.x, FLOOR - 4, v.w, 14, 6);
  ctx.fill();
  ctx.fillStyle = dark ? '#7d88c9' : '#ffffff';
  for (let x = v.x + 14; x < v.x + v.w - 14; x += 18) ctx.fillRect(x, FLOOR, 9, 5);
  ctx.restore();
}

/** Streaks of moving air from a fan. */
export function drawAir(ctx: Ctx, f: Fan, power: number, time: number, dark: boolean): void {
  if (power === 0) return;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  const sideways = f.push > 0 ? { left: 0.2, right: 0.6 } : { left: 0.6, right: 0.2 };
  const fade = f.up < 0 ? { left: 0.35, right: 0.35, top: 0.1, bottom: 0.55 } : { ...sideways, top: 0.45, bottom: 0.45 };
  if (!dark) softAir(ctx, [f.x, f.y, f.w, f.h], 0.2 * power, fade);
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  const down = f.up < 0;
  const count = down ? 7 : 6;
  for (let i = 0; i < count; i++) {
    const t = (time * (down ? 0.9 : 1.1) + i * 0.381) % 1;
    // Quickest near the blades.
    const u = t * (1.3 - 0.3 * t);
    const across = (i + 0.5) / count;
    ctx.globalAlpha = 0.8 * power * (dark ? DARK_AIR : 1) * Math.sin(t * Math.PI);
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

export function drawVacuum(ctx: Ctx, v: Vacuum, p: Palette, worldTime: number, time: number, dark: boolean): void {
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
  for (let i = 0; i < 5; i++) {
    const u = (time * 0.9 + i * 0.381) % 1;
    const y = FLOOR - 30 - u * (FLOOR - 100 - top);
    ctx.globalAlpha = 0.85 * (dark ? DARK_AIR : 1) * Math.sin(u * Math.PI);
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
