import { clamp } from '../maths.ts';
import { blend, INK, type Palette } from './palettes.ts';
import { box, circle, type Ctx, line, oval, polygon } from './shapes.ts';

/** The garden's dog, and the puppy that takes after it. */
export const DOG = { fur: '#e8b06a', cream: '#fbe9cf', ear: '#8a4b2a' };

/** Dim, but still plainly the same dog. */
export const furIn = (color: string, dark: boolean) => (dark ? blend(color, '#1c2450', 0.5) : color);

/**
 * Every cat has this head, facing left. It's the same size and has the same face wherever it turns up.
 * Gaze is where it's looking, from -1 to 1 each way. Eyes are half shut when open is 0.5.
 */
export function drawCatHead(ctx: Ctx, p: Palette, [gx, gy]: readonly [number, number], open = 1): void {
  ctx.fillStyle = p.cat;
  circle(ctx, 0, 0, 22);
  for (const side of [-1, 1]) polygon(ctx, [[side * 20.5, -5], [side * 19, -33], [side * 3.5, -19]]);
  for (const side of [-1, 1]) {
    const x = side * 8.5 - 2.5;
    ctx.fillStyle = '#ffe066';
    circle(ctx, x, -3, 6.4);
    ctx.fillStyle = INK;
    oval(ctx, x + clamp(gx, -1, 1) * 2.4, -3 + clamp(gy, -1, 1) * 2.2, open < 1 ? 1.8 : 2.4, 5);
    // The lids.
    ctx.fillStyle = p.cat;
    if (open < 1) ctx.fillRect(x - 7, -10, 14, 13 * (1 - open));
  }
  ctx.fillStyle = '#ff8fab';
  polygon(ctx, [[-6, 5.5], [1, 5.5], [-2.5, 9.5]]);
}

/** A sock, by its ankle. */
export function drawSock(ctx: Ctx, color: string): void {
  for (const [c, w] of [['#26324a', 27], [color, 20]] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.lineCap = ctx.lineJoin = 'round';
    line(ctx, [[-5, -14], [-5, 9], [10, 11]]);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-15, -17, 20, 6);
  ctx.fillRect(-15, -6, 20, 4);
}

/** A puppy's head, looking up at whatever it has thrown. Flap is how far its ears fly out, from 0 to 1. */
export function drawPupHead(ctx: Ctx, p: Palette, dark: boolean, [gx, gy]: readonly [number, number], flap: number): void {
  const ear = (side: number, grow: number) => oval(ctx, side * (25 + flap * 9), 2 - flap * 15, 9 + grow, 18 + grow, side * (-0.2 - flap * 1.05));
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, 29);
  for (const side of [-1, 1]) ear(side, 3.5);
  ctx.fillStyle = furIn(DOG.fur, dark);
  circle(ctx, 0, 0, 25);
  // A blaze up its forehead, and a muzzle.
  ctx.fillStyle = furIn(DOG.cream, dark);
  box(ctx, -4.5, -24, 9, 26, 4.5);
  ctx.fill();
  box(ctx, -15, 2, 30, 19, 9.5);
  ctx.fill();
  ctx.fillStyle = furIn(DOG.ear, dark);
  for (const side of [-1, 1]) ear(side, 0);
  for (const side of [-1, 1]) {
    ctx.fillStyle = dark ? '#dfe4ff' : '#ffffff';
    circle(ctx, side * 11, -5, 7.5);
    ctx.fillStyle = INK;
    circle(ctx, side * 11 + clamp(gx, -1, 1) * 2.4, -5 + clamp(gy, -1, 1) * 2.4, 4.6);
    ctx.fillStyle = '#ffffff';
    circle(ctx, side * 11 + clamp(gx, -1, 1) * 2.4 - 1.4, -6.8 + clamp(gy, -1, 1) * 2.4, 1.5);
  }
  ctx.fillStyle = INK;
  box(ctx, -6, 2, 12, 8, 4);
  ctx.fill();
}
