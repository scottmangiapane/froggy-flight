import { FLOOR } from './world.ts';

/**
 * How it all began: a frog in a terrarium, and a paper plane on the same shelf.
 * The flight itself starts at x = 0, just past the end of the shelf.
 */
export const SHELF = { x: -335, y: 315, w: 352, h: FLOOR - 315 };
export const TERRARIUM = { x: -306, y: 178, w: 150, h: 137 };
/** Where the plane is parked. */
const PARKED = -95;
/** Where the frog sits, on the soil. */
const HOME = { x: -236, y: 287 };
const FLIGHT_Y = 300;

const CROUCH = 0.13;
const JUMP = 0.5;
const SETTLE = 0.08;
const SLIDE = 0.58;
export const LANDED = CROUCH + JUMP;
export const LAUNCH_SECONDS = LANDED + SETTLE + SLIDE;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export interface IntroPose {
  planeX: number;
  frog: { x: number; y: number; angle: number; squash: number; phase: 'home' | 'jump' | 'aboard' };
  /** How far open the lid is, 0 to 1. */
  lid: number;
}

/** t is seconds since the first press; idle is a clock for waiting around. */
export function introPose(t: number, idle: number): IntroPose {
  const slide = clamp01((t - LANDED - SETTLE) / SLIDE);
  const planeX = PARKED * (1 - slide * slide);
  const lid = clamp01((t - CROUCH * 0.6) / 0.16);
  if (t < CROUCH) {
    // Hops on the spot now and then, eager to get out.
    const hop = t === 0 ? Math.max(0, Math.sin(((idle % 3.1) / 0.32) * Math.PI)) * (idle % 3.1 < 0.32 ? 1 : 0) : 0;
    const squash = 1 - 0.28 * clamp01(t / CROUCH);
    return { planeX, lid, frog: { x: HOME.x, y: HOME.y - hop * 13, angle: 0, squash, phase: 'home' } };
  }
  const f = clamp01((t - CROUCH) / JUMP);
  if (f < 1) {
    return {
      planeX,
      lid,
      frog: {
        x: HOME.x + (PARKED - HOME.x) * f,
        y: HOME.y + (FLIGHT_Y - HOME.y) * f - 4 * 185 * f * (1 - f),
        // Nose up on the way out, down on the way in.
        angle: -0.75 + 1.25 * f,
        squash: 1,
        phase: 'jump',
      },
    };
  }
  return { planeX, lid, frog: { x: planeX, y: FLIGHT_Y, angle: 0, squash: 1, phase: 'aboard' } };
}
