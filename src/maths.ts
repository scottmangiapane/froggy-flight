/** Small sums used all over. */

/** Keeps n between low and high. */
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Keeps n between 0 and 1. */
export const clamp01 = (n: number) => clamp(n, 0, 1);

/** Starts and ends gently, as u goes from 0 to 1. */
export const ease = (u: number) => u * u * (3 - 2 * u);

/** From a to b, as t goes from 0 to 1. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** An even-looking but patternless 0 to 1 for each i. */
export const scatter = (i: number) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;

/** The same things in a new order. */
export function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
