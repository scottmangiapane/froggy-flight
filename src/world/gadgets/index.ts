import type { Plane } from '../../flight/plane.ts';
import type { Wind } from '../space.ts';
import { ATTIC_RULES } from './attic.ts';
import { BIRDS_RULES } from './birds.ts';
import { BUSY_RULES } from './busy.ts';
import { type Gadget, type Rules, type Shape, SPRAY, toShape } from './gadget.ts';
import { GARAGE_RULES } from './garage.ts';
import { GARDEN_RULES } from './garden.ts';
import { GREENHOUSE_RULES } from './greenhouse.ts';
import { LAUNDRY_RULES } from './laundry.ts';
import { LOUNGE_RULES } from './lounge.ts';
import { MUSIC_RULES } from './music.ts';
import { OVERHEAD_RULES } from './overhead.ts';
import { PLAYROOM_RULES } from './playroom.ts';
import { POPUPS_RULES } from './popups.ts';
import { STRAYS_RULES } from './strays.ts';
import { WORKSHOP_RULES } from './workshop.ts';

/** Every gadget's rules, gathered from the files beside this one. */

export const POP_POINTS = 5;
export const POP_LIFT = 95;

/** Distance from a point to the nearest part of it, or less than 0 inside. */
export function distanceTo(g: Gadget, time: number, x: number, y: number): number {
  let nearest = Infinity;
  for (const shape of shapesOf(g, time)) nearest = Math.min(nearest, toShape(shape, x, y));
  return nearest;
}

const RULES: Rules = {
  ...PLAYROOM_RULES,
  ...MUSIC_RULES,
  ...LAUNDRY_RULES,
  ...GREENHOUSE_RULES,
  ...ATTIC_RULES,
  ...GARDEN_RULES,
  ...OVERHEAD_RULES,
  ...GARAGE_RULES,
  ...WORKSHOP_RULES,
  ...LOUNGE_RULES,
  ...BUSY_RULES,
  ...BIRDS_RULES,
  ...POPUPS_RULES,
  ...STRAYS_RULES,
};

export const pops = (g: Gadget): boolean => RULES[g.kind].pops ?? false;
export const isScary = (g: Gadget): boolean => RULES[g.kind].scary ?? false;

/** Whether it goes along the ground or through the air, rather than staying about where it is. */
export const travels = (g: Gadget): boolean => RULES[g.kind].middle !== undefined;

/** Where its middle is now. */
export const middleOf = (g: Gadget, time: number): number => RULES[g.kind].middle?.(g, time) ?? g.x;

/** Everything about it that the plane can hit. */
export const shapesOf = (g: Gadget, time: number): Shape[] => RULES[g.kind].shapes(g, time);

/** Adds whatever it's blowing, spraying or bubbling. */
export function gadgetWind(g: Gadget, time: number, x: number, y: number, wind: Wind): void {
  if (Math.abs(x - g.x) <= SPRAY + 20) RULES[g.kind].wind?.(g, time, x, y, wind);
}

export function stepGadget(g: Gadget, plane: Plane, dt: number, time: number): void {
  const { notices, step } = RULES[g.kind];
  if (g.t >= 0) g.t += dt;
  else if (notices && g.x > plane.x && g.x - plane.x < notices) g.t = 0;
  step?.(g, plane, dt, time);
}
