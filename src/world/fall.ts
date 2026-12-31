/** How quickly anything thrown or dropped falls: everything the same, whatever it is. Leaping animals and things caught by the wind go their own way. */
export const FALL = 1200;

/** Seconds to fall this far from rest. */
export const fallTime = (height: number): number => Math.sqrt((2 * height) / FALL);

/** Seconds in the air for something following y = (a straight line) - rise * f * (1 - f), with f from 0 to 1. */
export const airTime = (rise: number): number => Math.sqrt((2 * rise) / FALL);
