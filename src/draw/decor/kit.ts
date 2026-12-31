import { type Decor, DROP } from '../backdrop.ts';
import type { Palette } from '../palettes.ts';
import { crookedness, type Scene } from '../scene.ts';
import { box, circle, type Ctx, curve, line } from '../shapes.ts';

/** What wall art is made with. */

/** An empty picture frame, hung from a nail so that it can't be taken for a window. Leaves the paint set to p.decor. */
export function drawFrame(ctx: Ctx, x: number, y: number, w: number, h: number, p: Palette): void {
  ctx.strokeStyle = p.decor;
  ctx.lineCap = 'butt';
  ctx.lineWidth = 4;
  line(ctx, [[x + w * 0.25, y + 2], [x + w / 2, y - 26], [x + w * 0.75, y + 2]]);
  ctx.fillStyle = p.decor;
  circle(ctx, x + w / 2, y - 26, 5);
  box(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = p.decor2;
  box(ctx, x + 9, y + 9, w - 18, h - 18, 3);
  ctx.fill();
  ctx.fillStyle = p.decor;
}

/** Draws something hanging from (x, nail), as crooked as the plane has left it. Middle is how far down its middle is. */
export function hang(ctx: Ctx, scene: Scene, x: number, nail: number, middle: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, nail);
  ctx.rotate(crookedness(scene, x, middle + DROP));
  ctx.translate(-x, -nail);
  draw();
  ctx.restore();
}

/** A string between two nails, for things to hang from. Returns how low it is at each fraction of the way. */
export function drawString(ctx: Ctx, x: number, y: number, w: number, sag: number, p: Palette): (u: number) => number {
  ctx.strokeStyle = ctx.fillStyle = p.decor;
  ctx.lineWidth = 4;
  ctx.lineCap = 'butt';
  curve(ctx, [x, y], [x + w / 2, y + sag * 2], [x + w, y]);
  for (const nail of [x, x + w]) circle(ctx, nail, y, 5);
  return (u) => y + 4 * sag * u * (1 - u);
}

/** What a decoration's drawing depends on, besides where it is. */
export interface Hung {
  p: Palette;
  dark: boolean;
  time: number;
  scene: Scene;
}

export type DecorArtist = (ctx: Ctx, x: number, hung: Hung) => void;
export type DecorArt = Partial<Record<Decor, DecorArtist>>;
