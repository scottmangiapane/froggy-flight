import { clamp01, ease } from '../maths.ts';
import type { Ctx } from './shapes.ts';

/** Air and water with edges that fade away. */

/** Smoothly from 0 to 1 over a length. */
const ramp = (distance: number, length: number) => {
  const u = length === 0 ? 1 : clamp01(distance / length);
  return ease(u);
};

/** How strongly moving air shows with the lights off: faint streaks, and no pale block behind them. */
export const DARK_AIR = 0.32;

const textures = new Map<string, HTMLCanvasElement>();

/** White, as see-through as alphaAt says. Drawn once, small, then stretched to fit. */
function texture(key: string, w: number, h: number, alphaAt: (u: number, v: number) => number): HTMLCanvasElement {
  let canvas = textures.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(w, h);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) image.data.set([255, 255, 255, alphaAt(i / (w - 1), j / (h - 1)) * 255], (j * w + i) * 4);
    }
    ctx.putImageData(image, 0, 0);
    textures.set(key, canvas);
  }
  return canvas;
}

/**
 * Moving air: a pale block whose edges fade away. Each fade is a fraction of
 * the width or height.
 */
export function softAir(
  ctx: Ctx,
  [x, y, w, h]: [number, number, number, number],
  alpha: number,
  fade: { left: number; right: number; top: number; bottom: number },
): void {
  const image = texture(Object.values(fade).join(), 64, 64, (u, v) =>
    ramp(u, fade.left) * ramp(1 - u, fade.right) * ramp(v, fade.top) * ramp(1 - v, fade.bottom));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(image, x, y, w, h);
  ctx.restore();
}

/**
 * Air or water spreading upwards from a nozzle at x, y, and fading at its sides
 * and far end. Near and far are half its width at each end.
 */
export function softSpray(ctx: Ctx, x: number, y: number, [near, far, length]: [number, number, number], alpha: number): void {
  const image = texture(`spray ${near} ${far}`, 96, 96, (u, v) => {
    const half = near + (far - near) * (1 - v);
    const across = Math.abs(u - 0.5) * 2 * far;
    return ramp(half - across, half * 0.75) * ramp(v, 0.45) * ramp(1 - v, 0.04);
  });
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(image, x - far, y - length, far * 2, length);
  ctx.restore();
}
