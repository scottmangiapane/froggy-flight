/** What the frog does once its plane has come to rest: sulks, cheers up, and hops out. */

/** When each part starts, in seconds after landing. */
const SMILE = 2.6;
export const HOP_OUT = 3.5;
const HOP = 0.5;
/** How far from the plane it lands. */
export const HOP_REACH = 64;

export interface Recovery {
  sad: boolean;
  /** Eyes shut with happiness. */
  beaming: boolean;
  phase: 'aboard' | 'jump' | 'out';
  /** Its feet, from where it was sitting; x is in the direction it hops. */
  x: number;
  y: number;
  angle: number;
  squash: number;
}

/** t is seconds since landing. */
export function recoveryPose(t: number): Recovery {
  const pose: Recovery = { sad: t < SMILE, beaming: false, phase: 'aboard', x: 0, y: 0, angle: 0, squash: 1 };
  if (t < SMILE) return pose;
  if (t < HOP_OUT) {
    // Perks up, then crouches to jump.
    const perk = (t - SMILE) * 9;
    const crouch = Math.max(0, 1 - (HOP_OUT - t) / 0.16);
    pose.squash = 1 + 0.16 * Math.exp(-perk * 0.6) * Math.sin(perk * 1.6) - 0.24 * crouch;
    pose.beaming = t - SMILE < 0.6;
    return pose;
  }
  const f = (t - HOP_OUT) / HOP;
  if (f < 1) {
    return { ...pose, phase: 'jump', x: HOP_REACH * f, y: 8 * f - 4 * 58 * f * (1 - f), angle: -0.6 + 1.0 * f };
  }
  // Then little hops on the spot now and then, ready for another go.
  const s = t - HOP_OUT - HOP;
  const beat = s % 2.7;
  const hopping = beat > 1.6 && beat < 1.9;
  const landing = Math.exp(-s * 10) * Math.cos(s * 18);
  return {
    ...pose,
    phase: 'out',
    beaming: beat > 1.5 && beat < 2.3,
    x: HOP_REACH,
    y: 8 - (hopping ? Math.sin(((beat - 1.6) / 0.3) * Math.PI) * 15 : 0),
    squash: 1 - 0.28 * landing,
  };
}
