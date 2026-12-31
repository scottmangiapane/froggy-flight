import type { Solid, SolidKind } from '../../world/furniture.ts';
import type { Ctx } from '../shapes.ts';
import { BUILT_IN_SOLIDS } from './built-in.ts';
import type { Setting, SolidArtist } from './kit.ts';
import { KITCHEN_SOLIDS } from './kitchen.ts';
import { LOUNGE_SOLIDS } from './lounge.ts';
import { PLAY_SOLIDS } from './play.ts';
import { WORK_SOLIDS } from './work.ts';

/** Draws any furniture, using the artwork in the files beside this one. */

const SOLIDS: Record<SolidKind, SolidArtist> = {
  ...LOUNGE_SOLIDS, ...KITCHEN_SOLIDS, ...WORK_SOLIDS, ...PLAY_SOLIDS, ...BUILT_IN_SOLIDS,
  // Drawn behind whoever's sitting on it, by drawChair.
  seat() {},
};

export function drawSolid(ctx: Ctx, s: Solid, setting: Setting): void {
  ctx.fillStyle = setting.p.solid;
  SOLIDS[s.kind](ctx, s, setting);
}
