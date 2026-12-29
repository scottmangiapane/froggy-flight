/** Small sums used all over. */

/** Keeps n between 0 and 1. */
export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** From a to b, as t goes from 0 to 1. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** An even-looking but patternless 0 to 1 for each i. */
export const scatter = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;
