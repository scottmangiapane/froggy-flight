import { scatter } from '../maths.ts';
import { type Shower, SHOWER_HEAD } from '../world/furniture.ts';
import { CEILING, FLOOR } from '../world/space.ts';
import type { Palette } from './palettes.ts';
import { box, circle, type Ctx, line } from './shapes.ts';

/** Showers. */

/** Harmless, but wet. */
export function drawShower(ctx: Ctx, s: Shower, p: Palette, time: number): void {
  const middle = s.x + s.w / 2;
  ctx.save();
  ctx.lineCap = 'round';
  // A pale glass cubicle, a tray and the pipe.
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.16;
  ctx.fillRect(s.x, CEILING + 30, s.w, FLOOR - CEILING - 30);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.decor;
  ctx.fillRect(s.x - 5, CEILING + 30, 8, FLOOR - CEILING - 30);
  ctx.fillRect(s.x + s.w - 3, CEILING + 30, 8, FLOOR - CEILING - 30);
  box(ctx, s.x - 12, FLOOR - 9, s.w + 24, 12, 5);
  ctx.fill();
  ctx.fillRect(middle - 6, CEILING, 12, SHOWER_HEAD - CEILING - 10);
  box(ctx, middle - 58, SHOWER_HEAD - 16, 116, 18, [16, 16, 4, 4]);
  ctx.fill();
  ctx.strokeStyle = '#4f9be8';
  ctx.lineWidth = 4;
  const fall = FLOOR - SHOWER_HEAD;
  for (let i = 0; i < 38; i++) {
    const u = (time * 1.7 + i * 0.381) % 1;
    const across = scatter(i) - 0.5;
    const y = SHOWER_HEAD + 6 + u * (fall - 34);
    // Spreads out quickly, then falls straight.
    const x = middle + across * (100 + Math.min(1, u * 3) * (s.w - 116));
    ctx.globalAlpha = 0.75;
    line(ctx, [[x, y], [x, y + 24]]);
  }
  ctx.fillStyle = '#4f9be8';
  for (let i = 0; i < 9; i++) {
    const u = (time * 2.3 + i * 0.381) % 1;
    ctx.globalAlpha = 0.7 * (1 - u);
    circle(ctx, s.x + 14 + ((i * 0.618) % 1) * (s.w - 28), FLOOR - 10 - Math.sin(u * Math.PI) * 20, 4);
  }
  // Steam.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const u = (time * 0.22 + i * 0.381) % 1;
    ctx.globalAlpha = 0.28 * Math.sin(u * Math.PI);
    circle(ctx, s.x + ((i * 0.618) % 1) * s.w + Math.sin(time + i) * 14, FLOOR - 60 - u * 370, 18 + u * 26);
  }
  ctx.restore();
}
