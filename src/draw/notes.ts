import { type Ctx, line, oval } from './shapes.ts';
import { DARK_AIR } from './soft.ts';

/**
 * Notes drifting up and to the left, towards the plane, from whatever's playing music at x, y.
 * Everything that plays a tune has these. Power is how hard it's playing, 0 to 1.
 */
export function drawNotes(ctx: Ctx, x: number, y: number, time: number, dark: boolean, power = 1): void {
  if (power <= 0) return;
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const i of [0, 1]) {
    // No two things are in step.
    const u = (time * 0.55 + i / 2 + x * 0.0137) % 1;
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9 * power * (dark ? DARK_AIR : 1);
    const [nx, ny] = [x - u * 70, y - u * 70 + Math.sin(u * 9) * 8];
    oval(ctx, nx, ny, 8, 6, -0.4);
    line(ctx, [[nx + 7, ny], [nx + 7, ny - 26], [nx + 17, ny - 20]]);
  }
  ctx.globalAlpha = 1;
}
