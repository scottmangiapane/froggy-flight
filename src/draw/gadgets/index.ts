import type { Gadget, GadgetKind } from '../../world/gadgets/gadget.ts';
import type { Ctx } from '../shapes.ts';
import { ATTIC_ART } from './attic.ts';
import { BIRDS_ART } from './birds.ts';
import { BUSY_ART, drawChefBody } from './busy.ts';
import { GARAGE_ART } from './garage.ts';
import { drawOwlTree, drawPond, GARDEN_ART } from './garden.ts';
import { GREENHOUSE_ART } from './greenhouse.ts';
import type { Artist, Light } from './kit.ts';
import { LAUNDRY_ART } from './laundry.ts';
import { LOUNGE_ART } from './lounge.ts';
import { drawDiscoSpots, MUSIC_ART } from './music.ts';
import { drawProjection, OVERHEAD_ART } from './overhead.ts';
import { PLAYROOM_ART } from './playroom.ts';
import { POPUPS_ART } from './popups.ts';
import { STRAYS_ART } from './strays.ts';
import { WORKSHOP_ART } from './workshop.ts';

/** Draws any gadget, using the artwork in the files beside this one. */

/** Some have a part that goes behind the furniture. Shift is how far the wall there has slid. */
const BEHIND: Partial<Record<GadgetKind, (ctx: Ctx, g: Gadget, light: Light, shift: number) => void>> = {
  chef: drawChefBody,
  disco: drawDiscoSpots,
  pond: drawPond,
  owl: drawOwlTree,
  screen: drawProjection,
};

export function drawGadgetBehind(ctx: Ctx, g: Gadget, light: Light, shift = 0): void {
  BEHIND[g.kind]?.(ctx, g, light, shift);
}

export function drawGadget(ctx: Ctx, g: Gadget, light: Light): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ARTISTS[g.kind](ctx, g, light);
  ctx.restore();
}

const ARTISTS: Record<GadgetKind, Artist> = {
  ...PLAYROOM_ART,
  ...MUSIC_ART,
  ...LAUNDRY_ART,
  ...GREENHOUSE_ART,
  ...ATTIC_ART,
  ...GARDEN_ART,
  ...OVERHEAD_ART,
  ...GARAGE_ART,
  ...WORKSHOP_ART,
  ...LOUNGE_ART,
  ...BUSY_ART,
  ...BIRDS_ART,
  ...POPUPS_ART,
  ...STRAYS_ART,
};
