import type { Decor } from '../backdrop.ts';
import type { Ctx } from '../shapes.ts';
import { GARAGE_DECOR } from './garage.ts';
import type { DecorArtist, Hung } from './kit.ts';
import { KITCHEN_DECOR } from './kitchen.ts';
import { LOUNGE_DECOR } from './lounge.ts';
import { PLAY_DECOR } from './play.ts';
import { POSTERS_DECOR } from './posters.ts';
import { WORK_DECOR } from './work.ts';

/** Draws the pale things on walls, which can never be hit. */

const DECOR: Record<Decor, DecorArtist> = {
  ...LOUNGE_DECOR, ...KITCHEN_DECOR, ...WORK_DECOR, ...PLAY_DECOR, ...GARAGE_DECOR, ...POSTERS_DECOR,
};

export function drawDecor(ctx: Ctx, x: number, kind: Decor, hung: Hung): void {
  ctx.fillStyle = ctx.strokeStyle = hung.p.decor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  DECOR[kind](ctx, x, hung);
}
