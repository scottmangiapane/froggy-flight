import { FLIGHT_Y } from './run.ts';
import { FLOOR } from './world.ts';

/**
 * How it all began: a frog in a terrarium, and a paper plane on the same shelf.
 * The flight itself starts at x = 0, just past the end of the shelf.
 */
const SHELF_Y = FLIGHT_Y + 15;
export const SHELF = { x: -335, y: SHELF_Y, w: 352, h: FLOOR - SHELF_Y };
export const TERRARIUM = { x: -306, y: SHELF_Y - 137, w: 150, h: 137 };
/** Where the plane is parked. */
const PARKED = -95;
/** Where the frog sits, on the soil. */
const HOME = { x: -236, y: SHELF_Y - 28 };

const CROUCH = 0.1;
const JUMP = 0.46;
/** The plane is swept along at nearly the speed of the leap, up to the speed flights start at. */
const SWEPT = 270;
export const LAUNCH_SPEED = 320;
const SLIDE = (-2 * PARKED) / (SWEPT + LAUNCH_SPEED);
export const LANDED = CROUCH + JUMP;
export const LAUNCH_SECONDS = LANDED + SLIDE;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export interface IntroPose {
  planeX: number;
  frog: { x: number; y: number; angle: number; squash: number; phase: 'home' | 'jump' | 'aboard' };
  /** How far open the lid is, 0 to 1. */
  lid: number;
}

/** t is seconds since the first press; idle is a clock for waiting around. */
export function introPose(t: number, idle: number): IntroPose {
  const lid = clamp01((t - CROUCH * 0.5) / 0.16);
  if (t < CROUCH) {
    // Hops on the spot now and then, eager to get out.
    const hop = t === 0 ? Math.max(0, Math.sin(((idle % 3.1) / 0.32) * Math.PI)) * (idle % 3.1 < 0.32 ? 1 : 0) : 0;
    const squash = 1 - 0.28 * clamp01(t / CROUCH);
    return { planeX: PARKED, lid, frog: { x: HOME.x, y: HOME.y - hop * 13, angle: 0, squash, phase: 'home' } };
  }
  const f = (t - CROUCH) / JUMP;
  if (f < 1) {
    return {
      planeX: PARKED,
      lid,
      frog: {
        x: HOME.x + (PARKED - HOME.x) * f,
        y: HOME.y + (FLIGHT_Y - HOME.y) * f - 4 * 150 * f * (1 - f),
        // Nose up on the way out, down on the way in.
        angle: -0.75 + 1.05 * f,
        squash: 1,
        phase: 'jump',
      },
    };
  }
  // Lands running: the plane is off along the shelf that same instant.
  const s = Math.min(SLIDE, t - LANDED);
  const planeX = PARKED + SWEPT * s + (((LAUNCH_SPEED - SWEPT) / SLIDE) * s * s) / 2;
  const fade = Math.exp(-s * 12);
  return {
    planeX,
    lid,
    frog: { x: planeX, y: FLIGHT_Y, angle: 0.3 * fade, squash: 1 - 0.32 * fade * Math.cos(s * 20), phase: 'aboard' },
  };
}
